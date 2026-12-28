/**
 * Função serverless (Vercel) que protege o token do Instagram.
 * Configure INSTAGRAM_ACCESS_TOKEN nas Environment Variables do projeto.
 * 
 */
const MEDIA_TYPES = new Set(['IMAGE', 'VIDEO', 'CAROUSEL_ALBUM']);

// Só repassa URL https dos hosts de mídia do Instagram/Facebook.
function safeMediaUrl(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    const ok = ['cdninstagram.com', 'fbcdn.net'].some(
      (suffix) => host === suffix || host.endsWith('.' + suffix)
    );
    return ok ? url.href : null;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (!token) {
    return res.status(500).json({ error: 'Instagram token is not configured on the server.' });
  }

  const params = new URLSearchParams({
    fields: 'id,media_type,media_url,thumbnail_url,permalink,like_count,comments_count',
    limit: '6',
    access_token: token
  });

  try {
    const response = await fetch(`https://graph.instagram.com/me/media?${params.toString()}`, {
      signal: AbortSignal.timeout(8000),
    });
    const body = await response.json();

    if (!response.ok) {
      // Loga só código/tipo do erro (nunca o token) para diagnosticar
      // token expirado/inválido sem expor segredo ao visitante.
      console.error(
        'Instagram API error:',
        response.status,
        body?.error?.code,
        body?.error?.type,
        body?.error?.message || response.statusText
      );
      return res.status(502).json({ error: 'Unable to load Instagram feed.' });
    }

    // Só devolve ao navegador os campos necessários, já validados.
    // Reel (VIDEO) tem media_url de vídeo: o frontend usa thumbnail_url
    // como imagem do card. O token nunca é retornado.
    const data = Array.isArray(body.data) ? body.data.map((item) => ({
      id: item.id,
      media_type: MEDIA_TYPES.has(item.media_type) ? item.media_type : null,
      media_url: safeMediaUrl(item.media_url),
      thumbnail_url: safeMediaUrl(item.thumbnail_url),
      permalink: item.permalink,
      like_count: item.like_count,
      comments_count: item.comments_count
    })) : [];

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ data });
  } catch (error) {
    console.error('Instagram proxy error:', error);
    return res.status(500).json({ error: 'Unable to load Instagram feed.' });
  }
}
