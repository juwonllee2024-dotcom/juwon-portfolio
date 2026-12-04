"""Refresh the fallback video list and public playlists from the JuPT channel."""

import json
import re
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

CHANNEL_ID = "UCKGWcuTOudjaIS1Le_tsVsg"
CHANNEL = "https://www.youtube.com/@%EC%A3%BC%ED%94%BC%ED%8B%B0-JuPT"
NS = {"atom": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}


def get(url):
    request = Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "ko-KR,ko;q=0.9"})
    with urlopen(request, timeout=20) as response:
        return response.read()


def visible_playlists(value):
    if isinstance(value, dict):
        if value.get("contentType") == "LOCKUP_CONTENT_TYPE_PLAYLIST":
            playlist = value["contentId"]
            title = value["metadata"]["lockupMetadataViewModel"]["title"]["content"]
            image = value.get("contentImage", {}).get("collectionThumbnailViewModel", {})
            thumbnail = image.get("primaryThumbnail", {}).get("thumbnailViewModel", {})
            sources = thumbnail.get("image", {}).get("sources", [])
            cover = next((m[1] for s in sources if (m := re.match(r"https://i\.ytimg\.com/vi/([\w-]{11})/", s["url"]))), "")
            if re.fullmatch(r"[A-Za-z0-9_-]{10,100}", playlist) and title:
                yield {"id": playlist, "title": title, "cover": cover}
            return
        for child in value.values():
            yield from visible_playlists(child)
    elif isinstance(value, list):
        for child in value:
            yield from visible_playlists(child)


def main():
    feed = ET.fromstring(get(f"https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL_ID}"))
    videos = [
        {"id": item.findtext("yt:videoId", namespaces=NS),
         "title": item.findtext("atom:title", namespaces=NS),
         "date": item.findtext("atom:published", namespaces=NS)[:10]}
        for item in feed.findall("atom:entry", NS)
    ]
    if not videos:
        raise RuntimeError("JuPT feed returned no videos")
    html = get(CHANNEL + "/playlists").decode("utf-8")
    initial_data = re.search(r"ytInitialData\s*=\s*", html)
    if not initial_data:
        raise RuntimeError("YouTube playlists page did not return its channel data")
    page, _ = json.JSONDecoder().raw_decode(html[initial_data.end():])
    playlists = {p["id"]: p for p in visible_playlists(page["contents"])}
    seed = {"channel": CHANNEL, "channelId": CHANNEL_ID, "recent": videos, "playlists": list(playlists.values())}
    Path(__file__).with_name("youtube.json").write_text(
        json.dumps(seed, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Saved {len(videos)} recent videos and {len(playlists)} public playlists.")


if __name__ == "__main__":
    main()
