'use strict';

const assert = require('node:assert/strict');
const { validateCrawlUrl, validateUrlShape, isPublicIpv4 } = require('./url-policy');

async function run() {
  assert.equal(validateUrlShape('https://example.com/a').hostname, 'example.com');
  assert.equal(isPublicIpv4('8.8.8.8'), true);
  for (const address of ['127.0.0.1','10.1.2.3','172.16.0.1','192.168.1.1','169.254.1.1','100.64.0.1','224.0.0.1']) {
    assert.equal(isPublicIpv4(address), false, address);
    await assert.rejects(validateCrawlUrl('http://' + address + '/'), /non-public/);
  }

  for (const url of [
    'file:///etc/passwd', 'http://localhost/', 'http://user:pass@example.com/',
    'http://example.com:8080/', 'http://service.internal/'
  ]) assert.throws(() => validateUrlShape(url), undefined, url);

  await assert.rejects(
    validateCrawlUrl('https://mixed.example', {
      lookup: async () => [{ address: '8.8.8.8' }, { address: '10.0.0.1' }]
    }),
    /non-public/
  );
  await assert.rejects(
    validateCrawlUrl('https://v6.example', {
      lookup: async () => [{ address: '2001:4860:4860::8888' }]
    }),
    /safe public IPv4/
  );
  const dualStack = await validateCrawlUrl('https://dual-stack.example/path', {
    lookup: async () => [
      { address: '2607:f8b0:4005:805::200e' },
      { address: '93.184.216.34' }
    ]
  });
  assert.equal(dualStack.hostname, 'dual-stack.example');
  const safe = await validateCrawlUrl('https://public.example/path', {
    lookup: async () => [{ address: '93.184.216.34' }]
  });
  assert.equal(safe.hostname, 'public.example');

  console.log('SAQR crawler URL policy tests passed');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
