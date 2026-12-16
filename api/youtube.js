const PLAYLIST_ID =
  process.env.YOUTUBE_PLAYLIST_ID || "PLRwnBNEygbmU";

export default async function handler(req, res) {
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      success: false,
      error: "Missing YOUTUBE_API_KEY"
    });
  }

  try {
    const playlistUrl =
      "https://youtube.googleapis.com/youtube/v3/playlistItems" +
      `?part=snippet,contentDetails,status` +
      `&playlistId=${encodeURIComponent(PLAYLIST_ID)}` +
      `&maxResults=50` +
      `&key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(playlistUrl);
    const json = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        error: "YouTube playlistItems.list failed",
        details: json
      });
    }

    const data = (json.items || [])
      .map((item) => {
        const videoId =
          item?.contentDetails?.videoId ||
          item?.snippet?.resourceId?.videoId;

        if (!videoId) return null;

        const title = item?.snippet?.title || "";
        const privacyStatus = item?.status?.privacyStatus || "";

        // 삭제/비공개 영상은 포트폴리오에서 제외
        if (
          title === "Deleted video" ||
          title === "Private video" ||
          privacyStatus === "private"
        ) {
          return null;
        }

        const thumbnails = item?.snippet?.thumbnails || {};
        const thumbnail =
          thumbnails.maxres?.url ||
          thumbnails.standard?.url ||
          thumbnails.high?.url ||
          thumbnails.medium?.url ||
          thumbnails.default?.url ||
          "";

        return {
          id: videoId,
          title: title || "OH FILM",
          description: item?.snippet?.description || "",
          // 실제 영상 공개 날짜
          timestamp:
            item?.contentDetails?.videoPublishedAt ||
            item?.snippet?.publishedAt ||
            null,

          // 재생목록 추가 날짜도 보존
          added_to_playlist_at:
            item?.snippet?.publishedAt || null,

          video_published_at:
            item?.contentDetails?.videoPublishedAt || null,
          thumbnail_url: thumbnail,
          channel_title:
            item?.snippet?.videoOwnerChannelTitle ||
            item?.snippet?.channelTitle ||
            "YouTube",
          channel_id:
            item?.snippet?.videoOwnerChannelId ||
            item?.snippet?.channelId ||
            null,
          permalink: `https://www.youtube.com/watch?v=${videoId}`
        };
      })
      .filter(Boolean)
      .sort((a, b) => {
        const aTime = a.timestamp
          ? new Date(a.timestamp).getTime()
          : 0;
        const bTime = b.timestamp
          ? new Date(b.timestamp).getTime()
          : 0;

        return bTime - aTime;
      });

    res.setHeader(
      "Cache-Control",
      "s-maxage=300, stale-while-revalidate=900"
    );

    return res.status(200).json({
      success: true,
      playlist_id: PLAYLIST_ID,
      playlist_url: "https://youtube.com/playlist?list=PLRwnBNEygbmU",
      count: data.length,
      data
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      error: "YouTube API server error",
      message: error.message
    });
  }
}
