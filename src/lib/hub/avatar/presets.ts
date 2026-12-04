import { normalizeLook, type AvatarLook } from "./look";

/** Ready-made characters to start from, like the starting templates in a game's creator. */
export const PRESETS: { name: string; look: AvatarLook }[] = [
  {
    name: "Cozy",
    look: normalizeLook({
      body: "female",
      hairColor: "#6a452f",
      outfit: {
        hair: "shoulder_bob_hair",
        top: "f_sweater",
        bottom: "f_jeans",
        shoes: "pink_sleepers",
        glasses: "f_glasses_city",
      },
      face: { eyes: "f_eyes_02", brows: "f_eyebrows_01", mouth: "f_mouth_01" },
    }),
  },
  {
    name: "Street",
    look: normalizeLook({
      body: "male",
      skin: "#8d5a3b",
      hairColor: "#1d1a1f",
      outfit: {
        hair: "semi_afro",
        beard: "short_boxed_beard",
        top: "puffer_jacket_hoodie",
        bottom: "hip_hop_joggers",
        shoes: "sport_black_shoes",
        earrings: "golden_earring",
      },
      face: { eyes: "eyes_03", brows: "eyebrows_02", mouth: "mouth_02" },
    }),
  },
  {
    name: "Student",
    look: normalizeLook({
      body: "female",
      skin: "#e8b996",
      hairColor: "#1d1a1f",
      outfit: {
        hair: "two_tails",
        top: "school_shirt",
        bottom: "f_school_skirt",
        shoes: "ruby_red_loafer",
      },
      face: { eyes: "f_eyes_05", brows: "f_eyebrows_03", mouth: "f_mouth_03" },
    }),
  },
  {
    name: "Office",
    look: normalizeLook({
      body: "male",
      skin: "#f3cfb3",
      hairColor: "#3b2a22",
      outfit: {
        hair: "slicked_hair",
        top: "elegant_sweater",
        bottom: "oxford_pants",
        shoes: "classic_shoes",
        glasses: "rounded_sun_glasses",
      },
      face: { eyes: "eyes_01", brows: "eyebrows_01", mouth: "mouth_01" },
    }),
  },
  {
    name: "Sporty",
    look: normalizeLook({
      body: "female",
      skin: "#6b412a",
      hairColor: "#1d1a1f",
      outfit: {
        hair: "cornrows",
        top: "f_sport_purple_tshirt",
        bottom: "f_yoga_trousers",
        shoes: "sport_colored_shoes",
      },
      face: { eyes: "f_eyes_08", brows: "f_eyebrows_05", mouth: "f_mouth_05" },
    }),
  },
  {
    name: "Punk",
    look: normalizeLook({
      body: "male",
      skin: "#d19a72",
      hairColor: "#ff8fc7",
      outfit: {
        hair: "punk",
        top: "sleeveless_punk_shirt",
        bottom: "trash_jean",
        shoes: "m_mountainshoes.glb",
        earrings: "punk_piercing",
      },
      face: { eyes: "eyes_07", brows: "eyebrows_06", mouth: "mouth_05" },
    }),
  },
  {
    name: "Summer",
    look: normalizeLook({
      body: "female",
      skin: "#b07a52",
      hairColor: "#d6aa63",
      outfit: {
        hair: "curly_hair",
        top: "white_top",
        bottom: "f_short_blue_jeans",
        shoes: "red_sandals",
        glasses: "heart_glasses",
      },
      face: { eyes: "f_eyes_10", brows: "f_eyebrows_06", mouth: "f_mouth_07" },
    }),
  },
  {
    name: "Explorer",
    look: normalizeLook({
      body: "male",
      skin: "#e8b996",
      hairColor: "#a8743f",
      outfit: {
        hair: "casual_hair_03",
        beard: "full_beard",
        top: "safari_shirt",
        bottom: "safari_pants",
        shoes: "m_mountainshoes.glb",
      },
      face: { eyes: "eyes_05", brows: "eyebrows_04", mouth: "mouth_03" },
    }),
  },
];
