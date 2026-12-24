import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatEventDate,
  maskPhone,
  safeHttpsUrl,
  safeTelHref,
  startTimeToMinutes,
} from '../js/utils.js';

describe('startTimeToMinutes', () => {
  it('parses AM/PM times accurately', () => {
    assert.equal(startTimeToMinutes('12:00 AM'), 0);
    assert.equal(startTimeToMinutes('12:30 AM'), 30);
    assert.equal(startTimeToMinutes('09:30 AM'), 570);
    assert.equal(startTimeToMinutes('12:00 PM'), 720);
    assert.equal(startTimeToMinutes('01:15 PM'), 795);
    assert.equal(startTimeToMinutes('11:59 PM'), 1439);
  });

  it('parses 24-hour times and rejects invalid values', () => {
    assert.equal(startTimeToMinutes('00:00'), 0);
    assert.equal(startTimeToMinutes('14:45'), 885);
    assert.equal(startTimeToMinutes('14:45:00'), 885);
    assert.equal(startTimeToMinutes(''), Number.MAX_SAFE_INTEGER);
    assert.equal(startTimeToMinutes('To be announced'), Number.MAX_SAFE_INTEGER);
    assert.equal(startTimeToMinutes('13:00 PM'), Number.MAX_SAFE_INTEGER);
    assert.equal(startTimeToMinutes('09:75 AM'), Number.MAX_SAFE_INTEGER);
    assert.equal(startTimeToMinutes('25:00'), Number.MAX_SAFE_INTEGER);
  });
});

describe('safeHttpsUrl', () => {
  it('accepts valid HTTPS URLs', () => {
    assert.equal(
      safeHttpsUrl('https://www.google.com/maps?q=BHU'),
      'https://www.google.com/maps?q=BHU',
    );
    assert.equal(safeHttpsUrl('  https://bhu.ac.in  '), 'https://bhu.ac.in/');
  });

  it('rejects non-HTTPS and unsafe schemes', () => {
    assert.equal(safeHttpsUrl('http://example.com'), '');
    assert.equal(safeHttpsUrl('javascript:alert(1)'), '');
    assert.equal(safeHttpsUrl('data:text/html,<script>alert(1)</script>'), '');
    assert.equal(safeHttpsUrl('not a url'), '');
    assert.equal(safeHttpsUrl(''), '');
    assert.equal(safeHttpsUrl(null), '');
  });
});

describe('phone sanitiser and masking', () => {
  it('strips unsafe characters from tel: hrefs', () => {
    assert.equal(safeTelHref('+91 542-230 7222'), 'tel:+915422307222');
    assert.equal(safeTelHref('0542 (230) 7222'), 'tel:05422307222');
    assert.equal(safeTelHref('abc-def'), '');
    assert.equal(safeTelHref(''), '');
  });

  it('masks middle digits of phone numbers publicly', () => {
    assert.equal(maskPhone('+919876543210'), '+9*********10');
    assert.equal(maskPhone('1234'), '****');
    assert.equal(maskPhone(''), '');
  });
});

describe('formatEventDate', () => {
  it('formats festival days and DD-MM-YYYY strings without leading day zeroes or timezone shifts', () => {
    assert.equal(formatEventDate(1, 'en'), '6 January 2027');
    assert.equal(formatEventDate(5, 'en'), '10 January 2027');
    assert.equal(formatEventDate('06-01-2027', 'en'), '6 January 2027');
    assert.equal(formatEventDate(1, 'hi'), '6 जनवरी 2027');
    assert.equal(formatEventDate('09-01-2027', 'hi'), '9 जनवरी 2027');
  });

  it('returns empty string for invalid or missing day/date values', () => {
    assert.equal(formatEventDate(0, 'en'), '');
    assert.equal(formatEventDate(null, 'en'), '');
    assert.equal(formatEventDate('invalid', 'en'), '');
    assert.equal(formatEventDate('32-13-2027', 'en'), '');
  });
});
