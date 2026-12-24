import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mapEventRow, sortEvents } from '../js/api.js';

describe('event merge and sort', () => {
  it('merges remote event rows with bundled day, startTime, and venueId fallback', () => {
    const bundledById = new Map([
      [
        'music-classical-vocal',
        {
          id: 'music-classical-vocal',
          title: 'Classical Vocal Solo',
          hindiName: 'शास्त्रीय गायन एकल',
          category: 'Music',
          description: 'Bundled description',
          rules: 'Bundled rules',
          judgingCriteria: 'Bundled judging',
          day: 2,
          startTime: '09:30 AM',
          venueId: 'kn-udupa',
          maxParticipants: 1,
          maxAccompanists: 2,
          maxTotal: 3,
          minMinutes: 8,
          maxMinutes: 10,
          durationMin: 10,
          setupMinutes: 2,
          entriesPerUniversity: 1,
          coordinatorName: 'Coordinator',
          coordinatorPhone: '+919999999999',
          _order: 1,
        },
      ],
    ]);

    const merged = mapEventRow(
      {
        id: 'music-classical-vocal',
        title: 'Classical Vocal Solo (Updated)',
        day: 0,
        start_time: '',
        venue_id: '',
      },
      bundledById,
      new Map(),
      99,
    );

    assert.equal(merged.title, 'Classical Vocal Solo (Updated)');
    assert.equal(merged.day, 2);
    assert.equal(merged.startTime, '09:30 AM');
    assert.equal(merged.venueId, 'kn-udupa');
    assert.equal(merged._order, 1);
  });

  it('sorts events by day, then parsed start time, then original order', () => {
    const input = [
      { id: 'tba', day: 0, startTime: '', _order: 0 },
      { id: 'd2-pm', day: 2, startTime: '02:00 PM', _order: 1 },
      { id: 'd1-late-b', day: 1, startTime: '11:00 AM', _order: 4 },
      { id: 'd1-late-a', day: 1, startTime: '11:00 AM', _order: 2 },
      { id: 'd1-early', day: 1, startTime: '09:30 AM', _order: 5 },
      { id: 'd2-am', day: 2, startTime: '09:00 AM', _order: 3 },
    ];

    const sortedIds = sortEvents(input).map((e) => e.id);
    assert.deepEqual(sortedIds, [
      'd1-early',
      'd1-late-a',
      'd1-late-b',
      'd2-am',
      'd2-pm',
      'tba',
    ]);
  });
});
