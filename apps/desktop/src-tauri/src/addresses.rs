//! The addresses of the project's sites, fixed when the app is built: whoever installs it cannot point it elsewhere.

use url::Url;

/// The address named `name`. A release has no default and takes only `https`; a development build falls back to
/// `development`.
pub fn project_url(
    name: &str,
    given: Option<&str>,
    development: &str,
    release: bool,
) -> Result<Url, String> {
    let given = given.filter(|value| !value.is_empty());
    if release && given.is_none() {
        return Err(format!("{name} is required to build a release"));
    }
    let url =
        Url::parse(given.unwrap_or(development)).map_err(|error| format!("{name}: {error}"))?;
    match url.scheme() {
        "https" => Ok(url),
        "http" if !release => Ok(url),
        scheme => Err(format!("{name}: a release takes https, not {scheme}")),
    }
}
