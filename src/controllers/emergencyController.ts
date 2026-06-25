import type { Request, Response } from 'express';
import emergencyContacts from '../utils/emergencyContacts.json';

/**
 * Get emergency contacts for a specific state
 */
export async function getEmergencyContacts(req: Request, res: Response) {
  try {
    const state = req.params.state;

    if (!state) {
      return res.json({
        success: true,
        data: emergencyContacts,
      });
    }

    // Normalize state name (handle both "Lagos" and "lagos")
    const normalizedState = Object.keys(emergencyContacts).find(
      (s) => s.toLowerCase() === state.toLowerCase()
    );

    if (!normalizedState) {
      return res.status(404).json({
        success: false,
        error: `Emergency contacts not found for state: ${state}`,
      });
    }

    const contacts = (emergencyContacts as any)[normalizedState];

    res.json({
      success: true,
      data: {
        state: normalizedState,
        ...contacts,
      },
    });
  } catch (err) {
    console.error('[Emergency] getContacts error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch emergency contacts' });
  }
}
