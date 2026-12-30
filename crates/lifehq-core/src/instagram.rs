//! A person's Instagram picture, for their note.
//!
//! Instagram has no official way to ask for someone else's picture, so this reads what its
//! own website reads for a public profile page. It may refuse, or change, at any time.

use std::io::Read;
use std::time::Duration;

use base64::Engine;
use serde_json::Value;

use crate::github::Picture;
use crate::{Error, Result};

const SITE: &str = "https://www.instagram.com";
/// The id Instagram's website gives itself; not a secret or anyone's account.
const WEB_APP: &str = "936619743392459";

pub fn picture(handle: &str) -> Result<Picture> {
    picture_from(SITE, handle)
}

fn picture_from(site: &str, handle: &str) -> Result<Picture> {
    let handle = handle.trim().trim_start_matches('@');
    let valid = |b: u8| b.is_ascii_alphanumeric() || b == b'.' || b == b'_';
    if handle.is_empty() || handle.len() > 30 || !handle.bytes().all(valid) {
        return Err(Error::Web(format!("“{handle}” isn't an Instagram name")));
    }
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(20))
        .user_agent("Mozilla/5.0 (compatible; LifeHQ)")
        .try_proxy_from_env(site == SITE)
        .build();
    let profile: Value = agent
        .get(&format!(
            "{site}/api/v1/users/web_profile_info/?username={handle}"
        ))
        .set("X-IG-App-ID", WEB_APP)
        .call()
        .map_err(|error| {
            Error::Web(match error {
                ureq::Error::Status(404, _) => format!("Instagram has no one called @{handle}"),
                ureq::Error::Status(..) => {
                    "Instagram isn't giving pictures out right now: try later, or add one yourself"
                        .into()
                }
                e => format!("can't reach Instagram: {e}"),
            })
        })?
        .into_json()
        .map_err(|_| {
            Error::Web("Instagram asked for a sign-in: add the picture yourself".into())
        })?;
    let user = &profile["data"]["user"];
    let url = user["profile_pic_url_hd"]
        .as_str()
        .or(user["profile_pic_url"].as_str())
        .ok_or_else(|| Error::Web(format!("Instagram has no picture for @{handle}")))?;
    if site == SITE && !from_instagram(url) {
        return Err(Error::Web("Instagram sent an odd address".into()));
    }
    let response = agent
        .get(url)
        .call()
        .map_err(|e| Error::Web(format!("can't get the picture: {e}")))?;
    let extension = match response.content_type() {
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp",
        _ => return Err(Error::Web("Instagram sent something odd".into())),
    };
    let mut bytes = Vec::new();
    response
        .into_reader()
        .take(5 * 1024 * 1024)
        .read_to_end(&mut bytes)
        .map_err(|e| Error::Web(e.to_string()))?;
    Ok(Picture {
        extension: extension.into(),
        data: base64::engine::general_purpose::STANDARD.encode(bytes),
    })
}

/// Pictures come from Instagram's own servers, and only over https.
fn from_instagram(url: &str) -> bool {
    let host = url
        .strip_prefix("https://")
        .and_then(|rest| rest.split(['/', '?', '#']).next())
        .unwrap_or("");
    host.ends_with(".cdninstagram.com") || host.ends_with(".fbcdn.net")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_odd_names_and_addresses() {
        for bad in ["", "@", "ana ruiz", "ana/../x", "ana?x=1"] {
            assert!(picture_from("http://127.0.0.1:9", bad)
                .unwrap_err()
                .to_string()
                .contains("isn't an Instagram name"));
        }
        assert!(from_instagram(
            "https://scontent-mad1-1.cdninstagram.com/v/a.jpg?x=1"
        ));
        for bad in [
            "http://scontent.cdninstagram.com/a.jpg",
            "https://evil.com/.cdninstagram.com",
            "https://evil.com#.fbcdn.net",
            "https://cdninstagram.com.evil.com/a.jpg",
        ] {
            assert!(!from_instagram(bad), "{bad}");
        }
    }
}
