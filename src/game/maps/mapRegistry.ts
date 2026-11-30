import collisions from "../../data/collisions";

/**
 * Registry pusat untuk seluruh map di Pellet Town Adventure.
 *
 * Konvensi koordinat:
 * - tileX bergerak dari kiri ke kanan.
 * - tileY bergerak dari atas ke bawah.
 * - indeks collision dihitung dengan:
 *   index = tileY * widthInTiles + tileX
 *
 * Nilai collision:
 * - 0    = dapat dilewati.
 * - 1025 = tidak dapat dilewati.
 *
 * Konvensi posisi:
 * - offset      = posisi dunia sudut kiri atas GRID tile.
 *                 Semua collision, portal, signpost, grass zone, NPC,
 *                 dan spawn dihitung dari offset ini.
 * - imageOffset = geseran tambahan khusus untuk GAMBAR layer
 *                 (background dan foreground). Gunakan ini bila gambar
 *                 map perlu digeser beberapa piksel agar pas dengan grid,
 *                 tanpa menggeser data tile apa pun.
 *
 * Posisi gambar layer = offset + imageOffset (lihat getMapImageOrigin).
 */

export const EMPTY_TILE = 0;
export const COLLISION_TILE = 1025;

/**
 * Ukuran tile proyek dalam piksel.
 *
 * Sengaja tidak diimpor dari constants.ts untuk menghindari
 * circular dependency karena constants.ts mengimpor collisions.
 */
export const MAP_TILE_SIZE = 48;

export const PELLET_TOWN_MAP_ID = "pellet-town" as const;
export const STARTER_HOUSE_MAP_ID = "starter-house" as const;

export type GameMapId =
  | typeof PELLET_TOWN_MAP_ID
  | typeof STARTER_HOUSE_MAP_ID;

export interface TileCoordinate {
  tileX: number;
  tileY: number;
}

/**
 * Posisi dalam koordinat dunia Phaser (piksel).
 */
export interface WorldPosition {
  x: number;
  y: number;
}

/**
 * Alias lama, dipertahankan agar import yang sudah ada tetap valid.
 */
export type MapOffset = WorldPosition;

export interface MapSpawnPoint extends TileCoordinate {}

export interface GrassZone extends TileCoordinate {}

export interface MapPortal extends TileCoordinate {
  targetMapId: GameMapId;
  targetTileX: number;
  targetTileY: number;
  label: string;
}

export interface MapSignpost extends TileCoordinate {
  lines: string[];
}

/**
 * Arah hadap NPC.
 */
export type NPCFacing = "down" | "up" | "left" | "right";

export const NPC_FACING_VALUES: readonly NPCFacing[] = [
  "down",
  "up",
  "left",
  "right",
];

/**
 * Indeks frame spritesheet NPC 4 frame (konvensi villager/oldMan):
 * down = 0, left = 1, right = 2, up = 3.
 */
export const NPC_FACING_FRAMES: Readonly<Record<NPCFacing, number>> =
  Object.freeze({
    down: 0,
    left: 1,
    right: 2,
    up: 3,
  });

export interface MapNPC extends TileCoordinate {
  /** ID unik NPC di dalam satu map. */
  id: string;
  /** Nama tampilan NPC. */
  name: string;
  /** Texture key spritesheet yang sudah di-preload oleh scene. */
  textureKey: string;
  /** Skala sprite. Default: 3. */
  scale?: number;
  /** Arah hadap awal. Default: "down". */
  facing?: NPCFacing;
  /** Bila true, NPC berputar arah secara berkala. Default: false. */
  animate?: boolean;
  /** Baris-baris dialog yang dibaca saat pemain berinteraksi. */
  dialogue: string[];
}

export const DEFAULT_NPC_SCALE = 3;
export const DEFAULT_NPC_FACING: NPCFacing = "down";

export const DEFAULT_IMAGE_OFFSET: Readonly<WorldPosition> = Object.freeze({
  x: 0,
  y: 0,
});

export interface GameMapConfig {
  /** ID unik map yang digunakan ketika memulai atau berpindah scene. */
  id: GameMapId;
  /** Nama yang ditampilkan pada HUD area. */
  name: string;
  /** Lebar map dalam tile. */
  widthInTiles: number;
  /** Tinggi map dalam tile. */
  heightInTiles: number;
  /** Texture key Phaser untuk background. */
  backgroundKey: string;
  /** Lokasi file background di folder public. */
  backgroundPath: string;
  /** Texture key Phaser untuk foreground, bila tersedia. */
  foregroundKey?: string;
  /** Lokasi file foreground di folder public, bila tersedia. */
  foregroundPath?: string;
  /** Posisi dunia sudut kiri atas grid tile. */
  offset: WorldPosition;
  /** Geseran tambahan khusus untuk gambar layer. Default: { x: 0, y: 0 }. */
  imageOffset: WorldPosition;
  /** Titik spawn default ketika map dibuka tanpa koordinat tujuan. */
  defaultSpawn: MapSpawnPoint;
  /** Array collision datar dengan panjang: widthInTiles * heightInTiles. */
  collisions: number[];
  /** Daftar tile rumput yang dapat digunakan untuk encounter. */
  grassZones: GrassZone[];
  /** Daftar portal perpindahan antarmap. */
  portals: MapPortal[];
  /** Daftar papan yang dapat dibaca pemain. */
  signposts: MapSignpost[];
  /** Daftar NPC yang muncul di map ini. */
  npcs: MapNPC[];
}

const PELLET_TOWN_WIDTH = 70;
const PELLET_TOWN_HEIGHT = 40;

const STARTER_HOUSE_WIDTH = 20;
const STARTER_HOUSE_HEIGHT = 15;

/** Memastikan angka merupakan integer. */
const isInteger = (value: number): boolean => Number.isInteger(value);

/** Memastikan angka merupakan bilangan hingga. */
const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** Menghasilkan indeks array datar berdasarkan koordinat tile. */
export const tileToIndex = (
  tileX: number,
  tileY: number,
  widthInTiles: number
): number => tileY * widthInTiles + tileX;

/** Mengubah indeks array datar menjadi koordinat tile. */
export const indexToTile = (
  index: number,
  widthInTiles: number
): TileCoordinate => ({
  tileX: index % widthInTiles,
  tileY: Math.floor(index / widthInTiles),
});

/** Mengembalikan true bila koordinat tile berada di dalam map. */
export const isTileInsideMap = (
  tileX: number,
  tileY: number,
  widthInTiles: number,
  heightInTiles: number
): boolean =>
  isInteger(tileX) &&
  isInteger(tileY) &&
  tileX >= 0 &&
  tileY >= 0 &&
  tileX < widthInTiles &&
  tileY < heightInTiles;

/**
 * Membuat salinan collision supaya registry tidak mengubah array asli
 * yang diimpor dari src/data/collisions.ts.
 */
const cloneCollisions = (
  source: readonly number[],
  expectedLength: number,
  mapId: string
): number[] => {
  if (source.length !== expectedLength) {
    throw new Error(
      `[mapRegistry] Collision map "${mapId}" memiliki ` +
        `${source.length} elemen, tetapi seharusnya ${expectedLength}.`
    );
  }

  return Array.from(source);
};

/** Menetapkan nilai collision pada satu tile. */
const setCollisionTile = (
  collisionData: number[],
  widthInTiles: number,
  heightInTiles: number,
  tileX: number,
  tileY: number,
  value: number
): void => {
  if (!isTileInsideMap(tileX, tileY, widthInTiles, heightInTiles)) {
    throw new Error(
      `[mapRegistry] Tidak dapat mengubah collision tile ` +
        `(${tileX}, ${tileY}) karena berada di luar map ` +
        `${widthInTiles}×${heightInTiles}.`
    );
  }

  collisionData[tileToIndex(tileX, tileY, widthInTiles)] = value;
};

/**
 * Menjamin tile portal dan tile spawn bisa diinjak.
 *
 * Fungsi ini hanya mengubah salinan collision di registry dan tidak
 * mengubah file src/data/collisions.ts.
 */
const clearWalkableTiles = (
  collisionData: number[],
  widthInTiles: number,
  heightInTiles: number,
  tiles: readonly TileCoordinate[]
): void => {
  tiles.forEach(({ tileX, tileY }) => {
    setCollisionTile(
      collisionData,
      widthInTiles,
      heightInTiles,
      tileX,
      tileY,
      EMPTY_TILE
    );
  });
};

/**
 * Membuat kumpulan tile berbentuk persegi panjang.
 * Semua batas bersifat inklusif.
 */
const createRectangularTileArea = (
  startTileX: number,
  startTileY: number,
  endTileX: number,
  endTileY: number
): TileCoordinate[] => {
  if (endTileX < startTileX || endTileY < startTileY) {
    throw new Error("[mapRegistry] Batas area tile tidak valid.");
  }

  const result: TileCoordinate[] = [];

  for (let tileY = startTileY; tileY <= endTileY; tileY += 1) {
    for (let tileX = startTileX; tileX <= endTileX; tileX += 1) {
      result.push({ tileX, tileY });
    }
  }

  return result;
};

/**
 * Membuat collision map interior Starter House yang disesuaikan dengan
 * layout interior house.png (960×720 px = 20×15 tile).
 */
/**
 * Membuat collision Starter House berdasarkan aset:
 * public/assets/img/map/starter-house.png
 *
 * Ukuran asli aset: 1365×1024 px.
 * Grid terdekat dengan TILE_SIZE 48:
 * - 28 kolom = 1344 px
 * - 21 baris = 1008 px
 *
 * Selisih gambar:
 * - 21 px lebih lebar daripada grid
 * - 16 px lebih tinggi daripada grid
 *
 * Area collision:
 * - Dinding atas.
 * - Dinding kiri dan kanan.
 * - Dinding bawah, kecuali area pintu.
 * - Tempat tidur.
 * - Nakas dan lampu.
 * - Rak buku.
 * - Tangga.
 * - Meja komputer dan kursi.
 * - Tanaman.
 *
 * Area karpet tengah tidak memiliki collision.
 */
/**
 * Data collision Starter House hasil MapDebugEditor (F2),
 * dipotong ke area gambar starter-house.png (960×720 px = 20×15 tile).
 *
 * 0    = dapat dilewati
 * 1025 = tembok / furnitur
 *
 * Pintu keluar berada di baris 14, kolom 10–12.
 */
const STARTER_HOUSE_COLLISION_DATA: readonly number[] = [
  // y = 0
  1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025,
  // y = 1
  1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025,
  // y = 2
  1025, 1025, 1025, 1025, 1025, 1025, 1025, 0, 0, 0, 1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 3
  1025, 1025, 1025, 1025, 1025, 1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 4
  1025, 1025, 1025, 1025, 1025, 1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1025,
  // y = 5
  1025, 1025, 1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 6
  1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 7
  1025, 1025, 1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 8
  1025, 1025, 1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 9
  1025, 1025, 1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 10
  1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 11
  1025, 1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 12
  1025, 1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 13
  1025, 1025, 1025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  // y = 14
  1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 1025, 0, 0, 0, 1025, 1025, 1025, 1025, 1025, 1025, 1025,
];

/**
 * Membuat salinan collision Starter House.
 *
 * cloneCollisions sekaligus memastikan panjang data tepat 20 × 15 = 300.
 * Pintu keluar dan titik spawn dibuka ulang agar selalu bisa diinjak
 * walaupun data di atas diedit ulang lewat MapDebugEditor.
 */
const createStarterHouseCollisions = (): number[] => {
  const result = cloneCollisions(
    STARTER_HOUSE_COLLISION_DATA,
    STARTER_HOUSE_WIDTH * STARTER_HOUSE_HEIGHT,
    STARTER_HOUSE_MAP_ID
  );

  clearWalkableTiles(
    result,
    STARTER_HOUSE_WIDTH,
    STARTER_HOUSE_HEIGHT,
    [
      // Portal pintu keluar.
      { tileX: 10, tileY: 14 },
      { tileX: 11, tileY: 14 },
      { tileX: 12, tileY: 14 },

      // Jalur pendekatan pintu.
      { tileX: 10, tileY: 13 },
      { tileX: 11, tileY: 13 },
      { tileX: 12, tileY: 13 },

      // Spawn pemain.
      { tileX: 11, tileY: 12 },
    ]
  );

  return result;
};
/**
 * Grass zone utama Pellet Town.
 * Area dibagi menjadi beberapa petak supaya tidak seluruh persegi
 * rumput otomatis dianggap sebagai encounter zone.
 */
const createPelletTownGrassZones = (): GrassZone[] => {
  const zones: GrassZone[] = [
    ...createRectangularTileArea(43, 25, 48, 29),
    ...createRectangularTileArea(49, 27, 55, 33),
    ...createRectangularTileArea(36, 30, 41, 35),
  ];

  const uniqueZones = new Map<string, GrassZone>();

  zones.forEach((zone) => {
    uniqueZones.set(`${zone.tileX}:${zone.tileY}`, zone);
  });

  return Array.from(uniqueZones.values());
};

/**
 * Membuat salinan NPC agar data sumber tidak ikut berubah ketika
 * array config diedit saat runtime.
 */
const cloneNPC = (npc: MapNPC): MapNPC => ({
  ...npc,
  dialogue: [...npc.dialogue],
});

const PELLET_TOWN_DEFAULT_SPAWN: MapSpawnPoint = {
  tileX: 20,
  tileY: 20,
};

const PELLET_TOWN_PORTALS: MapPortal[] = [
  {
    tileX: 26,
    tileY: 17,
    targetMapId: STARTER_HOUSE_MAP_ID,
    targetTileX: 11,
    targetTileY: 13,
    label: "Masuk ke Rumah Pemula",
  },
  {
    tileX: 35,
    tileY: 1,
    targetMapId: PELLET_TOWN_MAP_ID,
    targetTileX: 35,
    targetTileY: 37,
    label: "Jalan Keluar Utara",
  },
];

const PELLET_TOWN_SIGNPOSTS: MapSignpost[] = [
  {
    tileX: 24,
    tileY: 17,
    lines: [
      "PELLET TOWN",
      "Kota kecil dengan hati yang besar.",
      "Mohon jangan memberi makan Draggle liar.",
    ],
  },
  {
    tileX: 32,
    tileY: 13,
    lines: [
      "Petunjuk Arah",
      "Utara: Jalan menuju pegunungan.",
      "Timur: Ladang dan rumput tinggi.",
      "Barat: Pusat kota dan rumah warga.",
    ],
  },
];

const PELLET_TOWN_NPCS: MapNPC[] = [
  {
    id: "karakter-a",
    name: "Karakter A",
    tileX: 49,
    tileY: 19,
    textureKey: "villager",
    scale: 3,
    facing: "left",
    animate: true,
    dialogue: [
      "Karakter A: Halo! Angin dari timur hari ini membawa bau rumput basah.",
      "Karakter A: Kalau mau lewat rumput tinggi, hati-hati sama Draggle liar, ya!",
    ],
  },
  {
    id: "karakter-b",
    name: "Karakter B",
    tileX: 20,
    tileY: 24,
    textureKey: "oldMan",
    scale: 3,
    facing: "down",
    animate: false,
    dialogue: [
      "Karakter B: Ah... tulang-tulangku sudah tua, Nak.",
      "Karakter B: Dulu aku juga trainer hebat. Sekarang aku trainer bantal.",
    ],
  },
];

const pelletTownCollisions = cloneCollisions(
  collisions,
  PELLET_TOWN_WIDTH * PELLET_TOWN_HEIGHT,
  PELLET_TOWN_MAP_ID
);

/**
 * Pastikan spawn, portal, dan titik kedatangan tidak tertutup
 * collision dari data lama.
 */
clearWalkableTiles(
  pelletTownCollisions,
  PELLET_TOWN_WIDTH,
  PELLET_TOWN_HEIGHT,
  [
    PELLET_TOWN_DEFAULT_SPAWN,

    /**
     * Portal masuk Starter House pada tile (26,17).
     * Tile di bawahnya dibuka sebagai jalur pendekatan.
     */
    { tileX: 26, tileY: 17 },
    { tileX: 26, tileY: 18 },

    /**
     * Portal jalan utara dan tile pendekatannya.
     */
    { tileX: 35, tileY: 1 },
    { tileX: 35, tileY: 2 },

    /**
     * Titik kedatangan sementara dari portal utara.
     */
    { tileX: 35, tileY: 37 },
    { tileX: 35, tileY: 36 },
  ]
);
const starterHouseCollisions = createStarterHouseCollisions();

export const PELLET_TOWN_MAP: GameMapConfig = {
  id: PELLET_TOWN_MAP_ID,
  name: "Pellet Town",
  widthInTiles: PELLET_TOWN_WIDTH,
  heightInTiles: PELLET_TOWN_HEIGHT,

  backgroundKey: "map-pellet-town-background",
  backgroundPath: "/assets/img/pellet-town.png",

  foregroundKey: "map-pellet-town-foreground",
  foregroundPath: "/assets/img/foregroundObjects.png",

  /**
   * Grid dimulai dari titik dunia (0, 0).
   * Gambar 3360×1920 tepat sama dengan 70×40 tile × 48 px.
   */
  offset: {
    x: 0,
    y: 0,
  },

  /**
   * Hasil kalibrasi posisi gambar Pellet Town terhadap grid.
   */
  imageOffset: {
    x: 40,
    y: 19,
  },

  defaultSpawn: {
    ...PELLET_TOWN_DEFAULT_SPAWN,
  },

  collisions: pelletTownCollisions,

  grassZones: createPelletTownGrassZones(),

  portals: PELLET_TOWN_PORTALS.map((portal) => ({
    ...portal,
  })),

  signposts: PELLET_TOWN_SIGNPOSTS.map((signpost) => ({
    ...signpost,
    lines: [...signpost.lines],
  })),

  npcs: PELLET_TOWN_NPCS.map(cloneNPC),
};

export const STARTER_HOUSE_MAP: GameMapConfig = {
  id: STARTER_HOUSE_MAP_ID,
  name: "Rumah Pemula",

  /**
   * starter-house.png berukuran 960×720 px,
   * tepat sama dengan 20×15 tile × 48 px.
   */
  widthInTiles: STARTER_HOUSE_WIDTH,
  heightInTiles: STARTER_HOUSE_HEIGHT,

  backgroundKey: "map-starter-house-background",

  /**
   * File fisik: public/assets/img/map/starter-house.png
   * URL runtime tanpa awalan "public".
   */
  backgroundPath: "/assets/img/map/starter-house.png",

  offset: {
    x: 0,
    y: 0,
  },

  imageOffset: {
    x: 0,
    y: 0,
  },

  /**
   * Spawn dua tile di atas pintu, supaya portal keluar
   * tidak langsung terinjak saat pemain masuk.
   */
  defaultSpawn: {
    tileX: 11,
    tileY: 12,
  },

  collisions: starterHouseCollisions,

  /**
   * Tidak ada encounter rumput di dalam rumah.
   */
  grassZones: [],

  /**
   * Pintu keluar selebar tiga tile pada baris 14.
   * Semua mengembalikan pemain ke (26,18), satu tile di bawah
   * portal masuk, agar tidak langsung masuk rumah lagi.
   */
  portals: [
    {
      tileX: 10,
      tileY: 14,
      targetMapId: PELLET_TOWN_MAP_ID,
      targetTileX: 26,
      targetTileY: 18,
      label: "Keluar ke Pellet Town",
    },
    {
      tileX: 11,
      tileY: 14,
      targetMapId: PELLET_TOWN_MAP_ID,
      targetTileX: 26,
      targetTileY: 18,
      label: "Keluar ke Pellet Town",
    },
    {
      tileX: 12,
      tileY: 14,
      targetMapId: PELLET_TOWN_MAP_ID,
      targetTileX: 26,
      targetTileY: 18,
      label: "Keluar ke Pellet Town",
    },
  ],

  /**
   * Dibaca dari tile (3,10) sambil menghadap ke atas.
   */
  signposts: [
    {
      tileX: 3,
      tileY: 9,
      lines: [
        "Komputer lama itu masih menyala.",
        "Di layarnya tertulis: PETUALANGAN DIMULAI SETELAH TEMPAT TIDUR DIRAPIKAN.",
        "Sepertinya Pak Darto menulis pesan ini dengan Caps Lock aktif.",
      ],
    },
  ],

  npcs: [],
};

/**
 * Registry map utama.
 * Object.freeze mencegah penambahan atau penghapusan entri registry secara tidak sengaja.
 */
export const MAP_REGISTRY: Readonly<Record<GameMapId, GameMapConfig>> =
  Object.freeze({
    [PELLET_TOWN_MAP_ID]: PELLET_TOWN_MAP,
    [STARTER_HOUSE_MAP_ID]: STARTER_HOUSE_MAP,
  });

/** Type guard untuk memeriksa apakah string merupakan ID map valid. */
export const isGameMapId = (mapId: string): mapId is GameMapId =>
  Object.prototype.hasOwnProperty.call(MAP_REGISTRY, mapId);

/** Mengambil konfigurasi map berdasarkan ID. */
export const getMapConfig = (mapId: GameMapId | string): GameMapConfig => {
  if (!isGameMapId(mapId)) {
    const availableMaps = Object.keys(MAP_REGISTRY).join(", ");

    throw new Error(
      `[mapRegistry] Map "${mapId}" tidak terdaftar. ` +
        `Map yang tersedia: ${availableMaps}.`
    );
  }

  return MAP_REGISTRY[mapId];
};

/** Mengambil konfigurasi map atau fallback ke Pellet Town. */
export const getMapConfigOrDefault = (mapId?: string | null): GameMapConfig => {
  if (!mapId || !isGameMapId(mapId)) {
    return PELLET_TOWN_MAP;
  }

  return MAP_REGISTRY[mapId];
};

/** Mengembalikan semua map sebagai array. */
export const getAllMapConfigs = (): GameMapConfig[] =>
  Object.values(MAP_REGISTRY);

/**
 * Mengembalikan posisi dunia sudut kiri atas gambar layer map
 * (background dan foreground) berdasarkan rumus: offset + imageOffset.
 */
export const getMapImageOrigin = (map: GameMapConfig): WorldPosition => {
  const imageOffset = map.imageOffset ?? DEFAULT_IMAGE_OFFSET;

  return {
    x: map.offset.x + imageOffset.x,
    y: map.offset.y + imageOffset.y,
  };
};

/**
 * Mengambil nilai collision pada koordinat tertentu.
 * Tile di luar map diperlakukan sebagai tembok.
 */
export const getCollisionAt = (
  map: GameMapConfig,
  tileX: number,
  tileY: number
): number => {
  if (!isTileInsideMap(tileX, tileY, map.widthInTiles, map.heightInTiles)) {
    return COLLISION_TILE;
  }

  return map.collisions[tileToIndex(tileX, tileY, map.widthInTiles)];
};

/** Mengembalikan true jika sebuah tile memiliki collision. */
export const isCollisionTile = (
  map: GameMapConfig,
  tileX: number,
  tileY: number
): boolean => getCollisionAt(map, tileX, tileY) === COLLISION_TILE;

/** Mengambil portal pada suatu tile. */
export const getPortalAt = (
  map: GameMapConfig,
  tileX: number,
  tileY: number
): MapPortal | undefined =>
  map.portals.find(
    (portal) => portal.tileX === tileX && portal.tileY === tileY
  );

/** Mengambil signpost pada suatu tile. */
export const getSignpostAt = (
  map: GameMapConfig,
  tileX: number,
  tileY: number
): MapSignpost | undefined =>
  map.signposts.find(
    (signpost) => signpost.tileX === tileX && signpost.tileY === tileY
  );

/** Mengambil NPC pada suatu tile. */
export const getNPCAt = (
  map: GameMapConfig,
  tileX: number,
  tileY: number
): MapNPC | undefined =>
  map.npcs.find((npc) => npc.tileX === tileX && npc.tileY === tileY);

/** Mengembalikan frame awal NPC berdasarkan arah hadapnya. */
export const getNPCFacingFrame = (npc: MapNPC): number =>
  NPC_FACING_FRAMES[npc.facing ?? DEFAULT_NPC_FACING];

/** Mengembalikan true bila tile termasuk grass zone. */
export const isGrassTile = (
  map: GameMapConfig,
  tileX: number,
  tileY: number
): boolean =>
  map.grassZones.some(
    (zone) => zone.tileX === tileX && zone.tileY === tileY
  );

/**
 * Mengubah tile map menjadi posisi dunia Phaser berdasarkan offset grid.
 * center = true menempatkan posisi pada pusat tile.
 */
export const tileToWorldPosition = (
  map: GameMapConfig,
  tileX: number,
  tileY: number,
  center = true
): WorldPosition => {
  const centerOffset = center ? MAP_TILE_SIZE / 2 : 0;

  return {
    x: map.offset.x + tileX * MAP_TILE_SIZE + centerOffset,
    y: map.offset.y + tileY * MAP_TILE_SIZE + centerOffset,
  };
};

/** Mengubah posisi dunia Phaser menjadi koordinat tile. */
export const worldToTilePosition = (
  map: GameMapConfig,
  worldX: number,
  worldY: number
): TileCoordinate => ({
  tileX: Math.floor((worldX - map.offset.x) / MAP_TILE_SIZE),
  tileY: Math.floor((worldY - map.offset.y) / MAP_TILE_SIZE),
});

/**
 * Memvalidasi satu konfigurasi map saat module dimuat agar kesalahan data
 * diketahui lebih awal sebelum pemain berinteraksi.
 */
export const validateMapConfig = (map: GameMapConfig): void => {
  if (!map.id.trim()) {
    throw new Error("[mapRegistry] Map harus memiliki ID.");
  }

  if (!map.name.trim()) {
    throw new Error(`[mapRegistry] Map "${map.id}" harus memiliki nama.`);
  }

  if (
    !isInteger(map.widthInTiles) ||
    map.widthInTiles <= 0 ||
    !isInteger(map.heightInTiles) ||
    map.heightInTiles <= 0
  ) {
    throw new Error(`[mapRegistry] Ukuran map "${map.id}" tidak valid.`);
  }

  const expectedCollisionLength = map.widthInTiles * map.heightInTiles;

  if (map.collisions.length !== expectedCollisionLength) {
    throw new Error(
      `[mapRegistry] Map "${map.id}" memiliki ` +
        `${map.collisions.length} data collision. ` +
        `Seharusnya ${expectedCollisionLength}.`
    );
  }

  if (!map.backgroundKey.trim()) {
    throw new Error(
      `[mapRegistry] Map "${map.id}" tidak memiliki backgroundKey.`
    );
  }

  if (!map.backgroundPath.trim()) {
    throw new Error(
      `[mapRegistry] Map "${map.id}" tidak memiliki backgroundPath.`
    );
  }

  if (
    (map.foregroundKey && !map.foregroundPath) ||
    (!map.foregroundKey && map.foregroundPath)
  ) {
    throw new Error(
      `[mapRegistry] Map "${map.id}" harus mengisi ` +
        "foregroundKey dan foregroundPath secara bersamaan."
    );
  }

  if (
    !map.offset ||
    !isFiniteNumber(map.offset.x) ||
    !isFiniteNumber(map.offset.y)
  ) {
    throw new Error(
      `[mapRegistry] Offset map "${map.id}" harus berisi ` +
        "x dan y berupa angka."
    );
  }

  if (
    !map.imageOffset ||
    !isFiniteNumber(map.imageOffset.x) ||
    !isFiniteNumber(map.imageOffset.y)
  ) {
    throw new Error(
      `[mapRegistry] imageOffset map "${map.id}" harus berisi ` +
        "x dan y berupa angka. Gunakan { x: 0, y: 0 } sebagai default."
    );
  }

  const validateCoordinate = (
    coordinate: TileCoordinate,
    label: string
  ): void => {
    if (
      !isTileInsideMap(
        coordinate.tileX,
        coordinate.tileY,
        map.widthInTiles,
        map.heightInTiles
      )
    ) {
      throw new Error(
        `[mapRegistry] ${label} map "${map.id}" pada tile ` +
          `(${coordinate.tileX}, ${coordinate.tileY}) ` +
          "berada di luar batas map."
      );
    }
  };

  validateCoordinate(map.defaultSpawn, "Default spawn");

  map.grassZones.forEach((zone, index) => {
    validateCoordinate(zone, `Grass zone ke-${index}`);
  });

  map.portals.forEach((portal, index) => {
    validateCoordinate(portal, `Portal ke-${index}`);

    if (!portal.label.trim()) {
      throw new Error(
        `[mapRegistry] Portal ke-${index} pada map ` +
          `"${map.id}" tidak memiliki label.`
      );
    }

    if (!isGameMapId(portal.targetMapId)) {
      throw new Error(
        `[mapRegistry] Portal "${portal.label}" pada map ` +
          `"${map.id}" mengarah ke map yang tidak terdaftar: ` +
          `"${portal.targetMapId}".`
      );
    }
  });

  map.signposts.forEach((signpost, index) => {
    validateCoordinate(signpost, `Signpost ke-${index}`);

    if (
      signpost.lines.length === 0 ||
      signpost.lines.some((line) => !line.trim())
    ) {
      throw new Error(
        `[mapRegistry] Signpost ke-${index} pada map ` +
          `"${map.id}" harus memiliki minimal satu baris teks.`
      );
    }
  });

  if (!Array.isArray(map.npcs)) {
    throw new Error(
      `[mapRegistry] Map "${map.id}" harus memiliki array npcs ` +
        "(gunakan [] bila tidak ada NPC)."
    );
  }

  const npcIds = new Set<string>();
  const npcTiles = new Map<string, string>();

  map.npcs.forEach((npc, index) => {
    const npcLabel =
      typeof npc.id === "string" && npc.id.trim()
        ? `NPC "${npc.id}"`
        : `NPC ke-${index}`;

    if (typeof npc.id !== "string" || !npc.id.trim()) {
      throw new Error(
        `[mapRegistry] NPC ke-${index} pada map ` +
          `"${map.id}" harus memiliki id.`
      );
    }

    if (npcIds.has(npc.id)) {
      throw new Error(
        `[mapRegistry] ID NPC "${npc.id}" muncul lebih dari ` +
          `sekali pada map "${map.id}".`
      );
    }

    npcIds.add(npc.id);

    if (typeof npc.name !== "string" || !npc.name.trim()) {
      throw new Error(
        `[mapRegistry] ${npcLabel} pada map "${map.id}" ` +
          "harus memiliki name."
      );
    }

    validateCoordinate(npc, npcLabel);

    if (typeof npc.textureKey !== "string" || !npc.textureKey.trim()) {
      throw new Error(
        `[mapRegistry] ${npcLabel} pada map "${map.id}" ` +
          "harus memiliki textureKey."
      );
    }

    if (
      npc.scale !== undefined &&
      (!isFiniteNumber(npc.scale) || npc.scale <= 0)
    ) {
      throw new Error(
        `[mapRegistry] ${npcLabel} pada map "${map.id}" ` +
          `memiliki scale tidak valid: ${String(npc.scale)}.`
      );
    }

    if (
      npc.facing !== undefined &&
      !NPC_FACING_VALUES.includes(npc.facing)
    ) {
      throw new Error(
        `[mapRegistry] ${npcLabel} pada map "${map.id}" ` +
          `memiliki facing tidak valid: "${String(npc.facing)}". ` +
          `Pilihan: ${NPC_FACING_VALUES.join(", ")}.`
      );
    }

    if (npc.animate !== undefined && typeof npc.animate !== "boolean") {
      throw new Error(
        `[mapRegistry] ${npcLabel} pada map "${map.id}" ` +
          "harus memiliki animate bertipe boolean."
      );
    }

    if (
      !Array.isArray(npc.dialogue) ||
      npc.dialogue.length === 0 ||
      npc.dialogue.some((line) => typeof line !== "string" || !line.trim())
    ) {
      throw new Error(
        `[mapRegistry] ${npcLabel} pada map "${map.id}" ` +
          "harus memiliki minimal satu baris dialog yang tidak kosong."
      );
    }

    const tileKey = `${npc.tileX}:${npc.tileY}`;
    const occupant = npcTiles.get(tileKey);

    if (occupant) {
      throw new Error(
        `[mapRegistry] ${npcLabel} dan NPC "${occupant}" pada map ` +
          `"${map.id}" menempati tile yang sama ` +
          `(${npc.tileX}, ${npc.tileY}).`
      );
    }

    npcTiles.set(tileKey, npc.id);

    if (getPortalAt(map, npc.tileX, npc.tileY)) {
      throw new Error(
        `[mapRegistry] ${npcLabel} pada map "${map.id}" berdiri ` +
          `di atas portal (${npc.tileX}, ${npc.tileY}). ` +
          "Portal tidak akan bisa diinjak pemain."
      );
    }

    if (getSignpostAt(map, npc.tileX, npc.tileY)) {
      throw new Error(
        `[mapRegistry] ${npcLabel} pada map "${map.id}" berdiri ` +
          `di atas signpost (${npc.tileX}, ${npc.tileY}).`
      );
    }

    if (
      npc.tileX === map.defaultSpawn.tileX &&
      npc.tileY === map.defaultSpawn.tileY
    ) {
      throw new Error(
        `[mapRegistry] ${npcLabel} pada map "${map.id}" berdiri ` +
          `di default spawn (${npc.tileX}, ${npc.tileY}). ` +
          "Pemain akan muncul bertumpuk dengan NPC."
      );
    }

    if (isCollisionTile(map, npc.tileX, npc.tileY)) {
      console.warn(
        `[mapRegistry] ${npcLabel} pada map "${map.id}" berada di ` +
          `collision tile (${npc.tileX}, ${npc.tileY}). ` +
          "Periksa dengan MapDebugEditor (F2) dan geser bila perlu."
      );
    }
  });
};

getAllMapConfigs().forEach(validateMapConfig);

getAllMapConfigs().forEach((sourceMap) => {
  sourceMap.portals.forEach((portal) => {
    const targetMap = getMapConfig(portal.targetMapId);

    if (
      !isTileInsideMap(
        portal.targetTileX,
        portal.targetTileY,
        targetMap.widthInTiles,
        targetMap.heightInTiles
      )
    ) {
      throw new Error(
        `[mapRegistry] Portal "${portal.label}" pada map ` +
          `"${sourceMap.id}" memiliki target tile ` +
          `(${portal.targetTileX}, ${portal.targetTileY}) ` +
          `di luar map "${targetMap.id}".`
      );
    }

    if (isCollisionTile(targetMap, portal.targetTileX, portal.targetTileY)) {
      throw new Error(
        `[mapRegistry] Portal "${portal.label}" pada map ` +
          `"${sourceMap.id}" mengarah ke collision tile ` +
          `(${portal.targetTileX}, ${portal.targetTileY}) ` +
          `di map "${targetMap.id}".`
      );
    }

    const blockingNPC = getNPCAt(
      targetMap,
      portal.targetTileX,
      portal.targetTileY
    );

    if (blockingNPC) {
      throw new Error(
        `[mapRegistry] Portal "${portal.label}" pada map ` +
          `"${sourceMap.id}" mengarah ke tile ` +
          `(${portal.targetTileX}, ${portal.targetTileY}) ` +
          `di map "${targetMap.id}" yang ditempati NPC ` +
          `"${blockingNPC.id}".`
      );
    }
  });
});

export default MAP_REGISTRY;