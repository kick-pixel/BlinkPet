import { Idl } from "@project-serum/anchor";

export const IDL: Idl = {
  version: "0.2.0",
  name: "blinkpet",
  instructions: [
    {
      name: "initConfig",
      accounts: [
        { name: "authority", isMut: true, isSigner: true },
        { name: "config", isMut: true, isSigner: false },
        { name: "foodMint", isMut: false, isSigner: false },
        { name: "treasury", isMut: true, isSigner: false },
        { name: "systemProgram", isMut: false, isSigner: false },
      ],
      args: [],
    },
    {
      name: "mintPet",
      accounts: [
        { name: "owner", isMut: true, isSigner: true },
        { name: "pet", isMut: true, isSigner: false },
        { name: "petArt", isMut: true, isSigner: false },
        { name: "config", isMut: false, isSigner: false },
        { name: "treasury", isMut: true, isSigner: false },
        { name: "systemProgram", isMut: false, isSigner: false },
        { name: "rent", isMut: false, isSigner: false },
      ],
      args: [],
    },
    {
      name: "interact",
      accounts: [
        { name: "owner", isMut: true, isSigner: true },
        { name: "pet", isMut: true, isSigner: false },
      ],
      args: [],
    },
    {
      name: "feed",
      accounts: [
        { name: "owner", isMut: true, isSigner: true },
        { name: "pet", isMut: true, isSigner: false },
        { name: "config", isMut: false, isSigner: false },
        { name: "foodMint", isMut: true, isSigner: false },
        { name: "userFoodAccount", isMut: true, isSigner: false },
        { name: "tokenProgram", isMut: false, isSigner: false },
      ],
      args: [],
    },
    {
      name: "clean",
      accounts: [
        { name: "owner", isMut: true, isSigner: true },
        { name: "pet", isMut: true, isSigner: false },
      ],
      args: [],
    },
    {
      name: "initArt",
      accounts: [
        { name: "owner", isMut: true, isSigner: true },
        { name: "petArt", isMut: true, isSigner: false },
        { name: "pet", isMut: false, isSigner: false },
      ],
      args: [{ name: "args", type: { defined: "InitArtArgs" } }],
    },
    {
      name: "writeChunk",
      accounts: [
        { name: "owner", isMut: true, isSigner: true },
        { name: "petArt", isMut: true, isSigner: false },
        { name: "pet", isMut: false, isSigner: false },
      ],
      args: [
        { name: "chunkOffset", type: "u16" },
        { name: "data", type: "bytes" },
      ],
    },
    {
      name: "finalizeArt",
      accounts: [
        { name: "owner", isMut: true, isSigner: true },
        { name: "petArt", isMut: true, isSigner: false },
        { name: "pet", isMut: true, isSigner: false },
      ],
      args: [],
    },
  ],
  accounts: [
    {
      name: "Pet",
      type: {
        kind: "struct",
        fields: [
          { name: "owner", type: "publicKey" },
          { name: "art_account", type: "publicKey" },
          { name: "birth_time", type: "i64" },
          { name: "last_update_time", type: "i64" },
          { name: "last_feed_time", type: "i64" },
          { name: "last_clean_time", type: "i64" },
          { name: "last_pet_time", type: "i64" },
          { name: "hunger", type: "u8" },
          { name: "happiness", type: "u8" },
          { name: "hygiene", type: "u8" },
          { name: "poop_count", type: "u8" },
          { name: "stage", type: "u8" },
          { name: "hatch_progress", type: "u8" },
          { name: "art_set", type: "bool" },
          { name: "bump", type: "u8" },
        ],
      },
    },
    {
      name: "PetArt",
      type: {
        kind: "struct",
        fields: [
          { name: "owner", type: "publicKey" },
          { name: "width", type: "u8" },
          { name: "height", type: "u8" },
          { name: "palette_len", type: "u8" },
          { name: "frame_count", type: "u8" },
          { name: "bump", type: "u8" },
          { name: "_pad0", type: "u8" },
          { name: "write_offset", type: "u16" },
          { name: "palette", type: { array: ["u8", 48] } },
          { name: "pixels", type: { array: ["u8", 4096] } },
        ],
      },
    },
    {
      name: "Config",
      type: {
        kind: "struct",
        fields: [
          { name: "authority", type: "publicKey" },
          { name: "food_mint", type: "publicKey" },
          { name: "treasury", type: "publicKey" },
          { name: "bump", type: "u8" },
        ],
      },
    },
  ],
  types: [
    {
      name: "InitArtArgs",
      type: {
        kind: "struct",
        fields: [
          { name: "width", type: "u8" },
          { name: "height", type: "u8" },
          { name: "palette_len", type: "u8" },
          { name: "frame_count", type: "u8" },
          { name: "palette", type: { array: ["u8", 48] } },
        ],
      },
    },
  ],
};
