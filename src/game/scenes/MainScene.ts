import Phaser from "phaser";

import {
  GAME_HEIGHT,
  GAME_WIDTH,
  TILE_SIZE,
  oldManImage,
  playerDownImage,
  playerLeftImage,
  playerRightImage,
  playerUpImage,
  villagerImage,
} from "../constants";

import { virtualPad } from "../virtualPad";

import {
  COLLISION_TILE,
  DEFAULT_NPC_SCALE,
  getMapConfigOrDefault,
  getMapImageOrigin,
  getNPCFacingFrame,
  getPortalAt,
  getSignpostAt,
  isGrassTile,
  isTileInsideMap,
  tileToWorldPosition,
  worldToTilePosition,
  type GameMapConfig,
  type MapPortal,
  type MapSignpost,
  type TileCoordinate,
} from "../maps/mapRegistry";

interface MainSceneInitData {
  mapId?: string;
  spawnTileX?: number;
  spawnTileY?: number;
}

type FacingDirection = "down" | "up" | "left" | "right";

interface KeyboardControls {
  W: Phaser.Input.Keyboard.Key;
  A: Phaser.Input.Keyboard.Key;
  S: Phaser.Input.Keyboard.Key;
  D: Phaser.Input.Keyboard.Key;
  SHIFT: Phaser.Input.Keyboard.Key;
}

const PLAYER_TEXTURE_KEYS: Record<FacingDirection, string> = {
  down: "player-down",
  up: "player-up",
  left: "player-left",
  right: "player-right",
};

const PLAYER_ANIMATION_KEYS: Record<
  FacingDirection,
  { walk: string; idle: string }
> = {
  down: { walk: "walk-down", idle: "idle-down" },
  up: { walk: "walk-up", idle: "idle-up" },
  left: { walk: "walk-left", idle: "idle-left" },
  right: { walk: "walk-right", idle: "idle-right" },
};

const NPC_DIRECTION_CYCLE = [0, 1, 3, 2] as const;

const PLAYER_SPEED = 200;
const PLAYER_RUNNING_MULTIPLIER = 1.5;

const PORTAL_REENTRY_COOLDOWN_MS = 700;
const INTERACTION_DEBOUNCE_MS = 250;
const BATTLE_CHECK_INTERVAL_MS = 350;
const BATTLE_CHANCE_PER_CHECK = 0.1;

const AREA_BANNER_VISIBLE_MS = 1_650;
const AREA_BANNER_FADE_MS = 300;

export default class MainScene extends Phaser.Scene {
  private currentMap!: GameMapConfig;

  private requestedSpawnTileX?: number;
  private requestedSpawnTileY?: number;

  private background?: Phaser.GameObjects.Image;
  private foreground?: Phaser.GameObjects.Image;

  private player!: Phaser.Physics.Arcade.Sprite;
  private boundaries!: Phaser.Physics.Arcade.StaticGroup;
  private npcGroup!: Phaser.Physics.Arcade.StaticGroup;
  private npcSprites: Phaser.Physics.Arcade.Sprite[] = [];

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyboardControls!: KeyboardControls;

  private dialogueBox!: Phaser.GameObjects.Container;
  private dialogueText!: Phaser.GameObjects.Text;
  private dialoguePromptText!: Phaser.GameObjects.Text;

  private pauseContainer!: Phaser.GameObjects.Container;
  private areaBannerContainer!: Phaser.GameObjects.Container;
  private areaBannerText!: Phaser.GameObjects.Text;

  private clockText!: Phaser.GameObjects.Text;

  private speed = PLAYER_SPEED;
  private lastDirection: FacingDirection = "down";
  private moving = false;

  private battleInitiated = false;
  private isTransitioning = false;
  private isInteracting = false;
  private isPaused = false;

  private activeDialogueLines: string[] = [];
  private activeDialogueIndex = 0;
  private activeDialogueNPC?: Phaser.Physics.Arcade.Sprite;

  private npcDirectionIndex = 0;
  private npcDirectionTimer?: Phaser.Time.TimerEvent;
  private clockTimer?: Phaser.Time.TimerEvent;

  private lastInteractTime = 0;
  private lastBattleCheckTime = 0;
  private portalBlockedUntil = 0;

  private unsubscribeVirtualPad?: () => void;

  constructor() {
    super({ key: "MainScene" });
  }

  public init(data: MainSceneInitData = {}): void {
    this.battleInitiated = false;
    this.isTransitioning = false;
    this.isInteracting = false;
    this.isPaused = false;

    this.moving = false;
    this.lastDirection = "down";

    this.activeDialogueLines = [];
    this.activeDialogueIndex = 0;
    this.activeDialogueNPC = undefined;

    this.lastInteractTime = 0;
    this.lastBattleCheckTime = 0;

    this.currentMap = getMapConfigOrDefault(data?.mapId);

    const hasValidSpawnX =
      typeof data?.spawnTileX === "number" && Number.isInteger(data.spawnTileX);
    const hasValidSpawnY =
      typeof data?.spawnTileY === "number" && Number.isInteger(data.spawnTileY);

    this.requestedSpawnTileX = hasValidSpawnX ? data.spawnTileX : undefined;
    this.requestedSpawnTileY = hasValidSpawnY ? data.spawnTileY : undefined;
  }

  public preload(): void {
    this.loadStaticTextures();
    this.loadCurrentMapTextures();
    this.loadCurrentMapNPCTextures();
  }

  public create(): void {
    this.createMapLayers();
    this.createWorldCollision();
    this.createNPCs();
    this.createPlayer();
    this.createPlayerAnimations();
    this.setupPhysics();

    this.createDialogueSystem();
    this.createPauseSystem();
    this.createClock();
    this.createAreaBanner();

    this.setupCamera();
    this.setupControls();
    this.setupInteractions();

    this.showAreaBanner(this.currentMap.name);
    this.cameras.main.fadeIn(400, 0, 0, 0);

    this.portalBlockedUntil = this.time.now + PORTAL_REENTRY_COOLDOWN_MS;

    this.events.once(
      Phaser.Scenes.Events.SHUTDOWN,
      this.handleSceneShutdown,
      this
    );
    this.events.once(
      Phaser.Scenes.Events.DESTROY,
      this.handleSceneShutdown,
      this
    );
  }

  public update(time: number): void {
    if (!this.player) {
      return;
    }

    if (this.isPlayerInputBlocked()) {
      this.stopPlayerMovement();
      return;
    }

    this.updatePlayerMovement();
    this.checkCurrentPortal(time);
    this.checkGrassEncounter(time);
  }

  private isPlayerInputBlocked(): boolean {
    return (
      this.isTransitioning ||
      this.isInteracting ||
      this.isPaused
    );
  }

  private loadStaticTextures(): void {
    if (!this.textures.exists("player-down")) {
      this.load.spritesheet("player-down", playerDownImage, {
        frameWidth: 48,
        frameHeight: 68,
      });
    }

    if (!this.textures.exists("player-up")) {
      this.load.spritesheet("player-up", playerUpImage, {
        frameWidth: 48,
        frameHeight: 68,
      });
    }

    if (!this.textures.exists("player-left")) {
      this.load.spritesheet("player-left", playerLeftImage, {
        frameWidth: 48,
        frameHeight: 68,
      });
    }

    if (!this.textures.exists("player-right")) {
      this.load.spritesheet("player-right", playerRightImage, {
        frameWidth: 48,
        frameHeight: 68,
      });
    }
  }

  private loadCurrentMapTextures(): void {
    if (!this.textures.exists(this.currentMap.backgroundKey)) {
      this.load.image(
        this.currentMap.backgroundKey,
        this.currentMap.backgroundPath
      );
    }

    if (
      this.currentMap.foregroundKey &&
      this.currentMap.foregroundPath &&
      !this.textures.exists(this.currentMap.foregroundKey)
    ) {
      this.load.image(
        this.currentMap.foregroundKey,
        this.currentMap.foregroundPath
      );
    }
  }

  private loadCurrentMapNPCTextures(): void {
    const npcTexturePaths: Record<string, string> = {
      villager: villagerImage,
      oldMan: oldManImage,
    };

    const requiredKeys = new Set(
      this.currentMap.npcs.map((npc) => npc.textureKey)
    );

    requiredKeys.forEach((textureKey) => {
      if (this.textures.exists(textureKey)) {
        return;
      }

      const path = npcTexturePaths[textureKey];
      if (!path) {
        console.warn(
          `[MainScene] Texture NPC "${textureKey}" tidak terdaftar ` +
            "pada npcTexturePaths. NPC tidak akan tampil."
        );
        return;
      }

      this.load.spritesheet(textureKey, path, {
        frameWidth: 16,
        frameHeight: 16,
      });
    });
  }

  private createMapLayers(): void {
    const imageOrigin = getMapImageOrigin(this.currentMap);

    this.background = this.add.image(
      imageOrigin.x,
      imageOrigin.y,
      this.currentMap.backgroundKey
    );
    this.background.setOrigin(0, 0).setDepth(0);

    if (
      this.currentMap.foregroundKey &&
      this.textures.exists(this.currentMap.foregroundKey)
    ) {
      this.foreground = this.add.image(
        imageOrigin.x,
        imageOrigin.y,
        this.currentMap.foregroundKey
      );
      this.foreground.setOrigin(0, 0).setDepth(20);
    }

    this.warnOnTextureSizeMismatch();
  }

  private warnOnTextureSizeMismatch(): void {
    if (!this.background) {
      return;
    }

    const gridWidth = this.currentMap.widthInTiles * TILE_SIZE;
    const gridHeight = this.currentMap.heightInTiles * TILE_SIZE;

    if (
      this.background.width === gridWidth &&
      this.background.height === gridHeight
    ) {
      return;
    }

    console.warn(
      `[MainScene] Ukuran background map "${this.currentMap.id}" ` +
        `adalah ${this.background.width} × ${this.background.height} px, ` +
        `sedangkan grid membutuhkan ${gridWidth} × ${gridHeight} px.`
    );
  }

  private createWorldCollision(): void {
    this.boundaries = this.physics.add.staticGroup();

    const { widthInTiles, heightInTiles, collisions } = this.currentMap;

    for (let tileY = 0; tileY < heightInTiles; tileY += 1) {
      for (let tileX = 0; tileX < widthInTiles; tileX += 1) {
        const index = tileY * widthInTiles + tileX;
        if (collisions[index] !== COLLISION_TILE) {
          continue;
        }

        const position = tileToWorldPosition(
          this.currentMap,
          tileX,
          tileY,
          true
        );

        const boundary = this.boundaries.create(
          position.x,
          position.y,
          ""
        ) as Phaser.Physics.Arcade.Sprite;

        boundary
          .setDisplaySize(TILE_SIZE, TILE_SIZE)
          .setVisible(false);

        boundary.refreshBody();
      }
    }
  }

  private createNPCs(): void {
    this.npcGroup = this.physics.add.staticGroup();
    this.npcSprites = [];

    this.currentMap.npcs.forEach((definition) => {
      if (!this.textures.exists(definition.textureKey)) {
        console.warn(
          `[MainScene] NPC "${definition.id}" dilewati karena ` +
            `texture "${definition.textureKey}" belum dimuat.`
        );
        return;
      }

      if (
        !isTileInsideMap(
          definition.tileX,
          definition.tileY,
          this.currentMap.widthInTiles,
          this.currentMap.heightInTiles
        )
      ) {
        console.warn(
          `[MainScene] NPC "${definition.id}" berada di luar map ` +
            `"${this.currentMap.id}" pada tile (${definition.tileX}, ${definition.tileY}).`
        );
        return;
      }

      const position = tileToWorldPosition(
        this.currentMap,
        definition.tileX,
        definition.tileY,
        true
      );

      const npc = this.physics.add.staticSprite(
        position.x,
        position.y,
        definition.textureKey,
        getNPCFacingFrame(definition)
      );

      npc
        .setScale(definition.scale ?? DEFAULT_NPC_SCALE)
        .setDepth(10)
        .setData("npcId", definition.id)
        .setData("npcName", definition.name)
        .setData("dialogue", [...definition.dialogue])
        .setData("baseFrame", getNPCFacingFrame(definition))
        .setData("animateDirection", definition.animate === true);

      npc.refreshBody();

      this.npcGroup.add(npc);
      this.npcSprites.push(npc);
    });

    const hasAnimatedNPC = this.npcSprites.some(
      (npc) => npc.getData("animateDirection") === true
    );

    if (hasAnimatedNPC) {
      this.npcDirectionTimer = this.time.addEvent({
        delay: 500,
        callback: this.cycleNPCDirection,
        callbackScope: this,
        loop: true,
      });
    }
  }

  private createPlayer(): void {
    const spawnTile = this.resolveSpawnTile();
    const spawnPosition = tileToWorldPosition(
      this.currentMap,
      spawnTile.tileX,
      spawnTile.tileY,
      true
    );

    this.player = this.physics.add.sprite(
      spawnPosition.x,
      spawnPosition.y,
      PLAYER_TEXTURE_KEYS.down,
      0
    );

    this.player
      .setDepth(10)
      .setCollideWorldBounds(true)
      .setSize(32, 32)
      .setOffset(8, 32);

    this.player.setData("spawnTileX", spawnTile.tileX);
    this.player.setData("spawnTileY", spawnTile.tileY);
  }

  private resolveSpawnTile(): TileCoordinate {
    const requestedTileX =
      this.requestedSpawnTileX ?? this.currentMap.defaultSpawn.tileX;
    const requestedTileY =
      this.requestedSpawnTileY ?? this.currentMap.defaultSpawn.tileY;

    if (
      isTileInsideMap(
        requestedTileX,
        requestedTileY,
        this.currentMap.widthInTiles,
        this.currentMap.heightInTiles
      )
    ) {
      const index =
        requestedTileY * this.currentMap.widthInTiles + requestedTileX;

      if (this.currentMap.collisions[index] !== COLLISION_TILE) {
        return { tileX: requestedTileX, tileY: requestedTileY };
      }

      console.warn(
        `[MainScene] Spawn (${requestedTileX}, ${requestedTileY}) ` +
          `pada map "${this.currentMap.id}" tertutup collision. ` +
          "Menggunakan default spawn."
      );
    }

    return {
      tileX: this.currentMap.defaultSpawn.tileX,
      tileY: this.currentMap.defaultSpawn.tileY,
    };
  }

  private setupPhysics(): void {
    this.physics.add.collider(this.player, this.boundaries);
    this.physics.add.collider(this.player, this.npcGroup);
  }

  private setupCamera(): void {
    const mapPixelWidth = this.currentMap.widthInTiles * TILE_SIZE;
    const mapPixelHeight = this.currentMap.heightInTiles * TILE_SIZE;

    this.physics.world.setBounds(
      this.currentMap.offset.x,
      this.currentMap.offset.y,
      mapPixelWidth,
      mapPixelHeight
    );

    this.cameras.main.setBounds(
      this.currentMap.offset.x,
      this.currentMap.offset.y,
      mapPixelWidth,
      mapPixelHeight
    );

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setRoundPixels(true);

    const requiredZoomX = GAME_WIDTH / mapPixelWidth;
    const requiredZoomY = GAME_HEIGHT / mapPixelHeight;
    const minimumZoom = Math.max(1, requiredZoomX, requiredZoomY);

    this.cameras.main.setZoom(minimumZoom);
  }

  private setupControls(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error("[MainScene] Keyboard plugin tidak tersedia.");
    }

    this.cursors = keyboard.createCursorKeys();
    this.keyboardControls = keyboard.addKeys({
      W: Phaser.Input.Keyboard.KeyCodes.W,
      A: Phaser.Input.Keyboard.KeyCodes.A,
      S: Phaser.Input.Keyboard.KeyCodes.S,
      D: Phaser.Input.Keyboard.KeyCodes.D,
      SHIFT: Phaser.Input.Keyboard.KeyCodes.SHIFT,
    }) as KeyboardControls;
  }

  private setupInteractions(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      return;
    }

    keyboard.on("keydown-SPACE", this.handleInteract, this);
    keyboard.on("keydown-ENTER", this.handleInteract, this);
    keyboard.on("keydown-ESC", this.handleCancel, this);
    keyboard.on("keydown-X", this.handleCancel, this);
    keyboard.on("keydown-B", this.handleCancel, this);
    keyboard.on("keydown-P", this.handlePauseKeyboard, this);

    this.unsubscribeVirtualPad = virtualPad.subscribe((button, isDown) => {
      if (!isDown) {
        return;
      }

      if (button === "a") {
        this.handleInteract();
        return;
      }

      if (button === "b") {
        this.handleCancel();
        return;
      }

      if (button === "start") {
        this.togglePause();
      }
    });
  }

  private updatePlayerMovement(): void {
    this.player.setVelocity(0);
    this.moving = false;

    const isLeft =
      this.cursors.left.isDown ||
      this.keyboardControls.A.isDown ||
      virtualPad.state.left;

    const isRight =
      this.cursors.right.isDown ||
      this.keyboardControls.D.isDown ||
      virtualPad.state.right;

    const isUp =
      this.cursors.up.isDown ||
      this.keyboardControls.W.isDown ||
      virtualPad.state.up;

    const isDown =
      this.cursors.down.isDown ||
      this.keyboardControls.S.isDown ||
      virtualPad.state.down;

    const isRunning =
      Boolean(this.cursors.shift?.isDown) ||
      this.keyboardControls.SHIFT.isDown ||
      virtualPad.state.b;

    const movementSpeed = isRunning
      ? this.speed * PLAYER_RUNNING_MULTIPLIER
      : this.speed;

    if (isLeft) {
      this.movePlayer("left", -movementSpeed, 0);
    } else if (isRight) {
      this.movePlayer("right", movementSpeed, 0);
    } else if (isUp) {
      this.movePlayer("up", 0, -movementSpeed);
    } else if (isDown) {
      this.movePlayer("down", 0, movementSpeed);
    }

    if (!this.moving) {
      this.playPlayerIdleAnimation();
    }
  }

  private movePlayer(
    direction: FacingDirection,
    velocityX: number,
    velocityY: number
  ): void {
    this.lastDirection = direction;
    this.moving = true;
    this.player.setVelocity(velocityX, velocityY);
    this.player.anims.play(PLAYER_ANIMATION_KEYS[direction].walk, true);
  }

  private stopPlayerMovement(): void {
    if (!this.player) {
      return;
    }

    this.player.setVelocity(0);
    this.moving = false;
    this.playPlayerIdleAnimation();
  }

  private playPlayerIdleAnimation(): void {
    if (!this.player?.anims) {
      return;
    }

    this.player.anims.play(
      PLAYER_ANIMATION_KEYS[this.lastDirection].idle,
      true
    );
  }

  private checkCurrentPortal(time: number): void {
    if (this.isTransitioning || time < this.portalBlockedUntil) {
      return;
    }

    const playerTile = this.getPlayerTile();
    const portal = getPortalAt(
      this.currentMap,
      playerTile.tileX,
      playerTile.tileY
    );

    if (!portal) {
      return;
    }

    void this.transitionThroughPortal(portal);
  }

  private async transitionThroughPortal(portal: MapPortal): Promise<void> {
    if (this.isTransitioning) {
      return;
    }

    this.isTransitioning = true;
    this.stopPlayerMovement();

    if (this.dialogueBox?.visible) {
      this.endDialogue();
    }

    await this.fadeOutCamera();

    this.scene.start("MainScene", {
      mapId: portal.targetMapId,
      spawnTileX: portal.targetTileX,
      spawnTileY: portal.targetTileY,
    } satisfies MainSceneInitData);
  }

  private fadeOutCamera(): Promise<void> {
    return new Promise((resolve) => {
      this.cameras.main.once(
        Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
        () => resolve()
      );
      this.cameras.main.fadeOut(420, 0, 0, 0);
    });
  }

  private checkGrassEncounter(time: number): void {
    if (this.battleInitiated || this.isTransitioning || !this.moving) {
      return;
    }

    if (time - this.lastBattleCheckTime < BATTLE_CHECK_INTERVAL_MS) {
      return;
    }

    this.lastBattleCheckTime = time;

    const playerTile = this.getPlayerTile();
    if (!isGrassTile(this.currentMap, playerTile.tileX, playerTile.tileY)) {
      return;
    }

    if (Math.random() > BATTLE_CHANCE_PER_CHECK) {
      return;
    }

    this.startBattle();
  }

  private startBattle(): void {
    if (this.battleInitiated || this.isTransitioning) {
      return;
    }

    this.battleInitiated = true;
    this.isTransitioning = true;
    this.stopPlayerMovement();

    const flash = this.add.rectangle(
      0,
      0,
      GAME_WIDTH,
      GAME_HEIGHT,
      0xffffff,
      1
    );
    flash.setOrigin(0, 0).setScrollFactor(0).setDepth(10_000);

    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 160,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        flash.destroy();

        const playerTile = this.getPlayerTile();
        this.scene.start("BattleScene", {
          returnMapId: this.currentMap.id,
          returnTileX: playerTile.tileX,
          returnTileY: playerTile.tileY,
        });
      },
    });
  }

  private handleInteract(): void {
    if (this.isTransitioning || this.isPaused) {
      return;
    }

    const now = Date.now();
    if (now - this.lastInteractTime < INTERACTION_DEBOUNCE_MS) {
      return;
    }
    this.lastInteractTime = now;

    if (this.isInteracting) {
      this.advanceDialogue();
      return;
    }

    const signpost = this.findInteractiveSignpost();
    if (signpost) {
      this.startSignpostDialogue(signpost);
      return;
    }

    const npc = this.findInteractiveNPC();
    if (npc) {
      this.startNPCDialogue(npc);
    }
  }

  private handleCancel(): void {
    if (this.isInteracting) {
      this.endDialogue();
      this.lastInteractTime = Date.now();
      return;
    }

    if (this.isPaused) {
      this.togglePause();
    }
  }

  private handlePauseKeyboard(): void {
    this.togglePause();
  }

  private findInteractiveSignpost(): MapSignpost | undefined {
    const playerTile = this.getPlayerTile();
    const playerTileSignpost = getSignpostAt(
      this.currentMap,
      playerTile.tileX,
      playerTile.tileY
    );

    if (playerTileSignpost) {
      return playerTileSignpost;
    }

    const frontTile = this.getTileInFront(playerTile, this.lastDirection);
    if (
      !isTileInsideMap(
        frontTile.tileX,
        frontTile.tileY,
        this.currentMap.widthInTiles,
        this.currentMap.heightInTiles
      )
    ) {
      return undefined;
    }

    return getSignpostAt(this.currentMap, frontTile.tileX, frontTile.tileY);
  }

  private startSignpostDialogue(signpost: MapSignpost): void {
    this.activeDialogueNPC = undefined;
    this.startDialogue([...signpost.lines]);
  }

  private findInteractiveNPC(): Phaser.Physics.Arcade.Sprite | undefined {
    const playerTile = this.getPlayerTile();
    const frontTile = this.getTileInFront(playerTile, this.lastDirection);

    const candidates = this.npcSprites.filter((npc) => {
      const npcTile = worldToTilePosition(this.currentMap, npc.x, npc.y);

      const onPlayerTile =
        npcTile.tileX === playerTile.tileX &&
        npcTile.tileY === playerTile.tileY;

      const onFrontTile =
        npcTile.tileX === frontTile.tileX && npcTile.tileY === frontTile.tileY;

      if (onPlayerTile || onFrontTile) {
        return true;
      }

      const distance = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        npc.x,
        npc.y
      );
      return distance <= 72;
    });

    if (candidates.length === 0) {
      return undefined;
    }

    candidates.sort((left, right) => {
      const leftDistance = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        left.x,
        left.y
      );
      const rightDistance = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        right.x,
        right.y
      );
      return leftDistance - rightDistance;
    });

    return candidates[0];
  }

  private startNPCDialogue(npc: Phaser.Physics.Arcade.Sprite): void {
    const dialogue = npc.getData("dialogue") as string[] | undefined;
    if (!dialogue || dialogue.length === 0) {
      return;
    }

    this.activeDialogueNPC = npc;
    this.faceNPCTowardPlayer(npc);
    this.startDialogue([...dialogue]);
  }

  private startDialogue(lines: string[]): void {
    if (lines.length === 0) {
      return;
    }

    this.stopPlayerMovement();
    this.isInteracting = true;
    this.activeDialogueLines = lines;
    this.activeDialogueIndex = 0;
    this.dialogueBox.setVisible(true);
    this.showCurrentDialogueLine();
  }

  private advanceDialogue(): void {
    if (!this.isInteracting) {
      return;
    }

    if (this.activeDialogueIndex >= this.activeDialogueLines.length - 1) {
      this.endDialogue();
      return;
    }

    this.activeDialogueIndex += 1;
    this.showCurrentDialogueLine();
  }

  private showCurrentDialogueLine(): void {
    const line = this.activeDialogueLines[this.activeDialogueIndex] ?? "";
    this.dialogueText.setText(line);

    const isLastLine =
      this.activeDialogueIndex >= this.activeDialogueLines.length - 1;
    this.dialoguePromptText.setText(
      isLastLine ? "[A / Space] Tutup" : "[A / Space] Lanjut"
    );
  }

  private endDialogue(): void {
    const npc = this.activeDialogueNPC;

    this.isInteracting = false;
    this.activeDialogueLines = [];
    this.activeDialogueIndex = 0;
    this.activeDialogueNPC = undefined;

    if (
      npc &&
      npc.active &&
      npc.getData("animateDirection") !== true
    ) {
      const baseFrame = npc.getData("baseFrame");
      if (typeof baseFrame === "number") {
        npc.setFrame(baseFrame);
      }
    }

    if (this.dialogueBox) {
      this.dialogueBox.setVisible(false);
    }
  }

  private faceNPCTowardPlayer(npc: Phaser.Physics.Arcade.Sprite): void {
    const deltaX = this.player.x - npc.x;
    const deltaY = this.player.y - npc.y;

    let frame = 0;
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      frame = deltaX < 0 ? 1 : 2;
    } else {
      frame = deltaY < 0 ? 3 : 0;
    }

    npc.setFrame(frame);
  }

  private getTileInFront(
    origin: TileCoordinate,
    direction: FacingDirection
  ): TileCoordinate {
    if (direction === "left") {
      return { tileX: origin.tileX - 1, tileY: origin.tileY };
    }
    if (direction === "right") {
      return { tileX: origin.tileX + 1, tileY: origin.tileY };
    }
    if (direction === "up") {
      return { tileX: origin.tileX, tileY: origin.tileY - 1 };
    }
    return { tileX: origin.tileX, tileY: origin.tileY + 1 };
  }

  private getPlayerTile(): TileCoordinate {
    return worldToTilePosition(this.currentMap, this.player.x, this.player.y);
  }

  private createDialogueSystem(): void {
    this.dialogueBox = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT - 76);
    this.dialogueBox.setScrollFactor(0).setDepth(900);

    const box = this.add.rectangle(0, 0, 840, 118, 0xf8f5df, 0.98);
    box.setStrokeStyle(4, 0x202028, 1);

    this.dialogueText = this.add.text(-392, -43, "", {
      fontFamily: "Courier, monospace",
      fontSize: "19px",
      color: "#202028",
      lineSpacing: 5,
      wordWrap: { width: 755, useAdvancedWrap: true },
    });

    this.dialoguePromptText = this.add.text(390, 32, "[A / Space]", {
      fontFamily: "Courier, monospace",
      fontSize: "13px",
      color: "#444450",
      backgroundColor: "#ded9c6",
      padding: { x: 7, y: 4 },
    });
    this.dialoguePromptText.setOrigin(1, 0.5);

    this.dialogueBox.add([box, this.dialogueText, this.dialoguePromptText]);
    this.dialogueBox.setVisible(false);
  }

  private createPauseSystem(): void {
    this.pauseContainer = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2);
    this.pauseContainer.setScrollFactor(0).setDepth(999);

    const overlay = this.add.rectangle(
      0,
      0,
      GAME_WIDTH,
      GAME_HEIGHT,
      0x000000,
      0.42
    );

    const panel = this.add.rectangle(0, 0, 260, 100, 0x10131b, 0.95);
    panel.setStrokeStyle(4, 0xffffff, 0.9);

    const pauseText = this.add.text(0, -13, "PAUSE", {
      fontFamily: "Courier, monospace",
      fontSize: "25px",
      color: "#ffffff",
      fontStyle: "bold",
    });
    pauseText.setOrigin(0.5);

    const helpText = this.add.text(0, 24, "START / P untuk lanjut", {
      fontFamily: "Courier, monospace",
      fontSize: "12px",
      color: "#c9ccd5",
    });
    helpText.setOrigin(0.5);

    this.pauseContainer.add([overlay, panel, pauseText, helpText]);
    this.pauseContainer.setVisible(false);
  }

  private togglePause(): void {
    if (this.isTransitioning || this.isInteracting) {
      return;
    }

    this.isPaused = !this.isPaused;
    this.pauseContainer.setVisible(this.isPaused);

    if (this.isPaused) {
      this.stopPlayerMovement();
    }
  }

  private createClock(): void {
    this.clockText = this.add.text(GAME_WIDTH - 18, 18, "", {
      fontFamily: "Courier, monospace",
      fontSize: "16px",
      color: "#ffffff",
      backgroundColor: "rgba(0, 0, 0, 0.72)",
      padding: { x: 10, y: 6 },
    });

    this.clockText.setOrigin(1, 0).setScrollFactor(0).setDepth(800);
    this.updateClock();

    this.clockTimer = this.time.addEvent({
      delay: 1_000,
      callback: this.updateClock,
      callbackScope: this,
      loop: true,
    });
  }

  private updateClock(): void {
    if (!this.clockText) {
      return;
    }

    const jakartaTime = new Date().toLocaleTimeString("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
    });

    this.clockText.setText(jakartaTime);
  }

  private createAreaBanner(): void {
    this.areaBannerContainer = this.add.container(18, 18);
    this.areaBannerContainer.setScrollFactor(0).setDepth(850);

    const background = this.add.rectangle(0, 0, 360, 66, 0x10131b, 0.88);
    background.setOrigin(0, 0).setStrokeStyle(2, 0xffffff, 0.4);

    const caption = this.add.text(16, 10, "MEMASUKI AREA", {
      fontFamily: "Courier, monospace",
      fontSize: "11px",
      color: "#b9bdc8",
    });

    this.areaBannerText = this.add.text(16, 29, "", {
      fontFamily: "Courier, monospace",
      fontSize: "21px",
      color: "#ffffff",
      fontStyle: "bold",
    });

    this.areaBannerContainer.add([
      background,
      caption,
      this.areaBannerText,
    ]);
    this.areaBannerContainer.setAlpha(0).setVisible(false);
  }

  private showAreaBanner(areaName: string): void {
    this.areaBannerText.setText(areaName);
    this.tweens.killTweensOf(this.areaBannerContainer);

    this.areaBannerContainer.setVisible(true).setAlpha(0).setX(-30);

    this.tweens.add({
      targets: this.areaBannerContainer,
      x: 18,
      alpha: 1,
      duration: AREA_BANNER_FADE_MS,
      ease: "Quad.easeOut",
      onComplete: () => {
        this.time.delayedCall(AREA_BANNER_VISIBLE_MS, () => {
          if (
            !this.areaBannerContainer ||
            !this.areaBannerContainer.active
          ) {
            return;
          }

          this.tweens.add({
            targets: this.areaBannerContainer,
            x: -20,
            alpha: 0,
            duration: AREA_BANNER_FADE_MS,
            ease: "Quad.easeIn",
            onComplete: () => {
              this.areaBannerContainer?.setVisible(false);
            },
          });
        });
      },
    });
  }

  private cycleNPCDirection(): void {
    this.npcDirectionIndex =
      (this.npcDirectionIndex + 1) % NPC_DIRECTION_CYCLE.length;
    const frame = NPC_DIRECTION_CYCLE[this.npcDirectionIndex];

    this.npcSprites.forEach((npc) => {
      if (npc.getData("animateDirection") !== true) {
        return;
      }

      if (this.activeDialogueNPC === npc && this.isInteracting) {
        return;
      }

      npc.setFrame(frame);
    });
  }

  private createPlayerAnimations(): void {
    const walkDirs: Array<{ key: string; tex: string }> = [
      { key: "walk-down", tex: "player-down" },
      { key: "walk-up", tex: "player-up" },
      { key: "walk-left", tex: "player-left" },
      { key: "walk-right", tex: "player-right" },
    ];

    walkDirs.forEach(({ key, tex }) => {
      if (!this.anims.exists(key)) {
        this.anims.create({
          key,
          frames: this.anims.generateFrameNumbers(tex, { start: 0, end: 3 }),
          frameRate: 10,
          repeat: -1,
        });
      }
    });

    const idleDirs: Array<{ key: string; tex: string }> = [
      { key: "idle-down", tex: "player-down" },
      { key: "idle-up", tex: "player-up" },
      { key: "idle-left", tex: "player-left" },
      { key: "idle-right", tex: "player-right" },
    ];

    idleDirs.forEach(({ key, tex }) => {
      if (!this.anims.exists(key)) {
        this.anims.create({
          key,
          frames: [{ key: tex, frame: 0 }],
          frameRate: 1,
        });
      }
    });
  }

  private handleSceneShutdown(): void {
    this.unsubscribeVirtualPad?.();
    this.unsubscribeVirtualPad = undefined;

    this.npcDirectionTimer?.remove(false);
    this.npcDirectionTimer = undefined;

    this.clockTimer?.remove(false);
    this.clockTimer = undefined;

    const keyboard = this.input.keyboard;
    if (keyboard) {
      keyboard.off("keydown-SPACE", this.handleInteract, this);
      keyboard.off("keydown-ENTER", this.handleInteract, this);
      keyboard.off("keydown-ESC", this.handleCancel, this);
      keyboard.off("keydown-X", this.handleCancel, this);
      keyboard.off("keydown-B", this.handleCancel, this);
      keyboard.off("keydown-P", this.handlePauseKeyboard, this);
    }

    virtualPad.releaseAll();

    this.activeDialogueLines = [];
    this.activeDialogueNPC = undefined;
    this.background = undefined;
    this.foreground = undefined;
  }
}