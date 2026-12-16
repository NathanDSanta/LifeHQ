//! Hub graphics: how much the 3D hub may use the graphics card on this computer.
//!
//! This is a per-computer choice (a gaming PC and a laptop want different
//! modes), so it lives in the app's config folder, not in the vault.

use std::fmt;
use std::str::FromStr;

use serde::{Deserialize, Serialize};

/// Where and how often the hub draws.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum GpuMode {
    /// The graphics card at full frame rate and quality.
    Full,
    /// The graphics card at a low frame rate, drawing only when something moves.
    #[default]
    Eco,
    /// A software renderer on the processor, leaving the graphics card alone.
    Processor,
    /// No drawing at all.
    Off,
}

/// How pretty each frame is. Auto follows the GPU mode.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Quality {
    #[default]
    Auto,
    Light,
    Balanced,
    High,
}

/// What the hub does while a game runs.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum GameAction {
    /// Stop drawing until the game ends.
    #[default]
    Pause,
    /// Keep drawing, at Processor's 20 fps on the Light preset (on the same renderer).
    Light,
    /// Change nothing.
    Keep,
}

/// The saved hub graphics settings.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", from = "serde_json::Value")]
pub struct HubGraphics {
    pub gpu: GpuMode,
    pub quality: Quality,
    pub on_game: GameAction,
}

impl GpuMode {
    pub const ALL: [GpuMode; 4] = [
        GpuMode::Full,
        GpuMode::Eco,
        GpuMode::Processor,
        GpuMode::Off,
    ];

    pub fn as_str(self) -> &'static str {
        match self {
            GpuMode::Full => "full",
            GpuMode::Eco => "eco",
            GpuMode::Processor => "processor",
            GpuMode::Off => "off",
        }
    }

    /// The name shown in menus.
    pub fn label(self) -> &'static str {
        match self {
            GpuMode::Full => "Full",
            GpuMode::Eco => "Eco",
            GpuMode::Processor => "Processor",
            GpuMode::Off => "Off",
        }
    }
}

impl fmt::Display for GpuMode {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

/// Any text that is not a known name.
#[derive(Debug, PartialEq, Eq)]
pub struct UnknownName;

impl FromStr for GpuMode {
    type Err = UnknownName;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        GpuMode::ALL
            .into_iter()
            .find(|m| m.as_str() == s)
            .ok_or(UnknownName)
    }
}

impl FromStr for Quality {
    type Err = UnknownName;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "auto" => Ok(Quality::Auto),
            "light" => Ok(Quality::Light),
            "balanced" => Ok(Quality::Balanced),
            "high" => Ok(Quality::High),
            _ => Err(UnknownName),
        }
    }
}

impl FromStr for GameAction {
    type Err = UnknownName;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "pause" => Ok(GameAction::Pause),
            "light" => Ok(GameAction::Light),
            "keep" => Ok(GameAction::Keep),
            _ => Err(UnknownName),
        }
    }
}

/// Reads saved settings. Each field falls back to its default on its own, so
/// one unknown value (say, from a newer version) never resets the others.
impl From<serde_json::Value> for HubGraphics {
    fn from(saved: serde_json::Value) -> Self {
        let text = |key: &str| saved.get(key).and_then(|v| v.as_str()).unwrap_or("");
        HubGraphics {
            gpu: text("gpu").parse().unwrap_or_default(),
            quality: text("quality").parse().unwrap_or_default(),
            on_game: text("onGame").parse().unwrap_or_default(),
        }
    }
}

impl HubGraphics {
    /// Reads the settings file's text; broken or missing text gives the defaults.
    pub fn from_json(text: &str) -> Self {
        serde_json::from_str::<serde_json::Value>(text)
            .unwrap_or_default()
            .into()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(json: &str) -> HubGraphics {
        serde_json::from_str(json).unwrap()
    }

    #[test]
    fn eco_is_the_default() {
        assert_eq!(parse("{}").gpu, GpuMode::Eco);
        assert_eq!(parse("{}").quality, Quality::Auto);
        assert_eq!(parse("{}").on_game, GameAction::Pause);
    }

    #[test]
    fn reads_saved_values() {
        let g = parse(r#"{"gpu":"processor","quality":"high","onGame":"keep"}"#);
        assert_eq!(g.gpu, GpuMode::Processor);
        assert_eq!(g.quality, Quality::High);
        assert_eq!(g.on_game, GameAction::Keep);
    }

    #[test]
    fn an_unknown_value_only_resets_its_own_field() {
        let g = parse(r#"{"gpu":"turbo","quality":"light","onGame":42}"#);
        assert_eq!(g.gpu, GpuMode::Eco);
        assert_eq!(g.quality, Quality::Light);
        assert_eq!(g.on_game, GameAction::Pause);
    }

    #[test]
    fn broken_text_gives_the_defaults() {
        assert_eq!(HubGraphics::from_json("not json"), HubGraphics::default());
        assert_eq!(HubGraphics::from_json("[1, 2]"), HubGraphics::default());
    }

    #[test]
    fn round_trips_through_json() {
        let g = HubGraphics {
            gpu: GpuMode::Off,
            quality: Quality::Balanced,
            on_game: GameAction::Light,
        };
        let json = serde_json::to_string(&g).unwrap();
        assert_eq!(
            json,
            r#"{"gpu":"off","quality":"balanced","onGame":"light"}"#
        );
        assert_eq!(parse(&json), g);
    }

    #[test]
    fn names_parse_back() {
        for mode in GpuMode::ALL {
            assert_eq!(mode.as_str().parse::<GpuMode>(), Ok(mode));
        }
        assert_eq!("".parse::<GpuMode>(), Err(UnknownName));
    }
}
