const CHANNEL_ID =
  process.env.YOUTUBE_CHANNEL_ID || "UCzBB1zb328-FLzZp_26kjnw";

export default async function handler(req, res) {
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      success: false,
      error: "Missing YOUTUBE_API_KEY"
    });
  }

  try {
    // 1) 채널의 업로드 재생목록 ID 가져오기
    const channelUrl =
      "https://youtube.googleapis.com/youtube/v3/channels" +
      `?part=contentDetails&id=${encodeURIComponent(CHANNEL_ID)}` +
      `&key=${encodeURIComponent(apiKey)}`;

    const channelResponse = await fetch(channelUrl);
    const channelJson = await channelResponse.json();

    if (!channelResponse.ok) {
      return res.status(channelResponse.status).json({
        success: false,
        error: "YouTube channels.list failed",
        details: channelJson
      });
    }

    const uploadsPlaylistId =
      channelJson?.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;

    if (!uploadsPlaylistId) {
      return res.status(404).json({
        success: false,
        error: "Uploads playlist not found"
      });
    }

    // 2) 업로드 재생목록에서 최신 영상 불러오기
    const playlistUrl =
      "https://youtube.googleapis.com/youtube/v3/playlistItems" +
      `?part=snippet,contentDetails` +
      `&playlistId=${encodeURIComponent(uploadsPlaylistId)}` +
      `&maxResults=12` +
      `&key=${encodeURIComponent(apiKey)}`;

    const playlistResponse = await fetch(playlistUrl);
    const playlistJson = await playlistResponse.json();

    if (!playlistResponse.ok) {
      return res.status(playlistResponse.status).json({
        success: false,
        error: "YouTube playlistItems.list failed",
        details: playlistJson
      });
    }

    const data = (playlistJson.items || [])
      .map((item) => {
        const videoId =
          item?.contentDetails?.videoId ||
          item?.snippet?.resourceId?.videoId;

        if (!videoId) return null;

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
          title: item?.snippet?.title || "OH FILM",
          description: item?.snippet?.description || "",
          timestamp:
            item?.contentDetails?.videoPublishedAt ||
            item?.snippet?.publishedAt ||
            null,
          thumbnail_url: thumbnail,
          permalink: `https://www.youtube.com/watch?v=${videoId}`
        };
      })
      .filter(Boolean);

    res.setHeader(
      "Cache-Control",
      "s-maxage=300, stale-while-revalidate=900"
    );

    return res.status(200).json({
      success: true,
      channel_id: CHANNEL_ID,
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
