import type { Request, Response } from 'express';
import { getCachedBrief } from '../services/cache/briefCacheService';
import { generateDailyBrief } from '../services/ai/briefService';

export async function getDailyBrief(req: Request, res: Response) {
  try {
    const period = (req.query.period as string) || 'today';

    // Try cache first — instant response
    const cached = await getCachedBrief(period);
    if (cached) {
      return res.json({ success: true, data: cached });
    }

    // Fallback: also check 'today' if no period match
    if (period !== 'today') {
      const todayCached = await getCachedBrief('today');
      if (todayCached) {
        return res.json({ success: true, data: todayCached });
      }
    }

    // Last resort: generate on-the-fly (slow, but only happens on first ever request)
    const brief = await generateDailyBrief(new Date());
    res.json({ success: true, data: brief });
  } catch (err) {
    console.error('[Brief] Error:', err);
    res.status(500).json({ success: false, error: 'Failed to generate brief' });
  }
}
