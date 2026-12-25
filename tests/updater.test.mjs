import assert from 'node:assert/strict';
import test from 'node:test';
import { compareSemver, isTrustedGitHubAssetUrl } from '../src/services/updater.ts';

test('compareSemver orders versions accurately', () => {
  assert.equal(compareSemver('1.1.0', '1.0.1'), 1);
  assert.equal(compareSemver('v2.0.0', '1.9.9'), 1);
  assert.equal(compareSemver('1.1.0', '1.1.0'), 0);
  assert.equal(compareSemver('1.0.0', '1.1.0'), -1);
  assert.equal(compareSemver('v1.2.0-beta.1', '1.1.9'), 1);
});

test('isTrustedGitHubAssetUrl allows only trusted HTTPS GitHub hosts', () => {
  assert.equal(
    isTrustedGitHubAssetUrl('https://github.com/Nisarg0077/NatTrack-Rust/releases/download/v1.1.0/NetTrack.exe'),
    true
  );
  assert.equal(
    isTrustedGitHubAssetUrl('https://objects.githubusercontent.com/github-production-release-asset/123'),
    true
  );
  assert.equal(isTrustedGitHubAssetUrl('http://github.com/foo/bar.apk'), false);
  assert.equal(isTrustedGitHubAssetUrl('https://github.com.evil.com/foo/bar.apk'), false);
  assert.equal(isTrustedGitHubAssetUrl('https://user:pass@github.com/foo/bar.apk'), false);
  assert.equal(isTrustedGitHubAssetUrl('not-a-url'), false);
  assert.equal(isTrustedGitHubAssetUrl(null), false);
});
