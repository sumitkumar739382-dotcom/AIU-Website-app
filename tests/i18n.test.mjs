import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getStrings } from '../js/i18n.js';

describe('i18n key parity', () => {
  it('has identical keys and non-empty strings in English and Hindi', () => {
    const en = getStrings('en');
    const hi = getStrings('hi');
    const enKeys = Object.keys(en).sort();
    const hiKeys = Object.keys(hi).sort();

    assert.deepEqual(hiKeys, enKeys);

    for (const key of enKeys) {
      assert.equal(typeof en[key], 'string', `EN key ${key} must be a string`);
      assert.equal(typeof hi[key], 'string', `HI key ${key} must be a string`);
      assert.ok(en[key].trim().length > 0, `EN key ${key} must not be empty`);
      assert.ok(hi[key].trim().length > 0, `HI key ${key} must not be empty`);
    }
  });

  it('uses To be announced wording for missing values in both languages', () => {
    assert.equal(getStrings('en').to_be_announced, 'To be announced');
    assert.equal(getStrings('hi').to_be_announced, 'घोषित किया जाना बाकी');
  });
});
