# Changelog

## [0.5.0](https://github.com/divmora/show-and-tell/compare/v0.4.0...v0.5.0) (2026-12-08)


### Features

* **sdk:** bake click effects into recorded video ([#38](https://github.com/divmora/show-and-tell/issues/38)) ([41ecc62](https://github.com/divmora/show-and-tell/commit/41ecc62c8375ee00a0b7fb3276f95e1755686e92))


### Bug Fixes

* resolve remaining medium CodeQL alerts ([#37](https://github.com/divmora/show-and-tell/issues/37)) ([dddc73f](https://github.com/divmora/show-and-tell/commit/dddc73f694055c77619b9ac2d65b306e3acb28c0))
* **sdk:** prevent markup injection in DOM replayer and standalone player ([#36](https://github.com/divmora/show-and-tell/issues/36)) ([1e433f1](https://github.com/divmora/show-and-tell/commit/1e433f143b77ef1648533227f7e5ba6d117b1605))
* **server:** block path traversal in direct upload endpoint ([#35](https://github.com/divmora/show-and-tell/issues/35)) ([953671e](https://github.com/divmora/show-and-tell/commit/953671e7e97f3f7d3524b44595fedc88f0ee5344))


### Documentation

* add Commercial section and pricing page ([#39](https://github.com/divmora/show-and-tell/issues/39)) ([1f997aa](https://github.com/divmora/show-and-tell/commit/1f997aa797926d8eebdb8083859484caa3939f2e))


### Miscellaneous Chores

* **deps:** bump all dependencies to latest ([#32](https://github.com/divmora/show-and-tell/issues/32)) ([5932bc3](https://github.com/divmora/show-and-tell/commit/5932bc380a79d0112ae71339987e20bdc385c8d1))


### Continuous Integration

* declare least-privilege workflow permissions ([#34](https://github.com/divmora/show-and-tell/issues/34)) ([ad3320a](https://github.com/divmora/show-and-tell/commit/ad3320a803fb204156e363da011e1941482d16ff))
* run Lint PR on pull_request instead of pull_request_target ([#41](https://github.com/divmora/show-and-tell/issues/41)) ([c39a711](https://github.com/divmora/show-and-tell/commit/c39a711b3fa3ccf69c048b207a486f0f1117611a))

## [0.4.0](https://github.com/divmora/show-and-tell/compare/v0.3.0...v0.4.0) (2026-10-08)


### Features

* **dom:** add same-origin and cross-origin iframe recording and replay ([c6ac349](https://github.com/divmora/show-and-tell/commit/c6ac3499e8d2419c4ad7ec11a47731a91074d7a6))
* **tools:** screen annotation & telestrator drawing tools ([#16](https://github.com/divmora/show-and-tell/issues/16)) ([afca669](https://github.com/divmora/show-and-tell/commit/afca669f766ee6cfef79cb68ecc61d6fd758d800))
* **ux:** global keyboard shortcuts and hands-free recording hotkeys ([#15](https://github.com/divmora/show-and-tell/issues/15)) ([b1f3f09](https://github.com/divmora/show-and-tell/commit/b1f3f0905f187ed7267bf2380d33f9403c40ae23))


### Miscellaneous Chores

* **deps:** migrate monorepo package manager to pnpm ([8237d3c](https://github.com/divmora/show-and-tell/commit/8237d3c233891741a7248a8fb310faa5a0b70807))
* **deps:** upgrade typescript to 6.x ([2c209ed](https://github.com/divmora/show-and-tell/commit/2c209ed81b5c80239a4a3049248ac2447bb808d7))
* **deps:** upgrade typescript to 7.x ([a250ad5](https://github.com/divmora/show-and-tell/commit/a250ad538b09b8abcb7bd8e1e724ec16331bf8c8))
* **deps:** upgrade vite to 7.x and configure pnpm version in workflows ([1dce5bc](https://github.com/divmora/show-and-tell/commit/1dce5bcb2875ad786e580de03b5908eec3f26b09))
* **deps:** upgrade vite to 8.x ([4bcbc3a](https://github.com/divmora/show-and-tell/commit/4bcbc3a69aaf9a8eb5334fea3bc0b17a632a8a37))
* **deps:** upgrade vite-plugin-dts to 5.x ([d61557d](https://github.com/divmora/show-and-tell/commit/d61557d4a2d193e0fae06162143c59bcf266c91d))
* **deps:** upgrade vitest to 4.x ([6128ca4](https://github.com/divmora/show-and-tell/commit/6128ca493bc02988314dda7389f6900e2b80703c))
* **deps:** upgrade vitest to 5.x ([360cbc7](https://github.com/divmora/show-and-tell/commit/360cbc7ac806ec72c69c490b6f80e2bc74a18368))
* **license:** switch repository license from BSL 1.1 to Apache 2.0 ([0fd82b0](https://github.com/divmora/show-and-tell/commit/0fd82b015ab2df1e4c5e5097acb4379e27766138))

## [0.3.0](https://github.com/divmora/show-and-tell/compare/v0.2.0...v0.3.0) (2026-09-18)


### Features

* **audio:** add Live Microphone Audio Level Meter (VU Meter) and Silent Mic Alert ([#12](https://github.com/divmora/show-and-tell/issues/12)) ([23986ee](https://github.com/divmora/show-and-tell/commit/23986ee0e6781f57db66f2b8ce611bc4969d4565))
* **ci:** automate npm releases and configure [@divmora](https://github.com/divmora) package scopes ([6736292](https://github.com/divmora/show-and-tell/commit/6736292f35008f283484ffdb45b815784a61b888))
* **diagnostics:** add Full Network Request & Response Inspector (HAR-lite) ([#19](https://github.com/divmora/show-and-tell/issues/19)) ([ac88a75](https://github.com/divmora/show-and-tell/commit/ac88a752e43fe0d2eb5de0be244cb131cc2486c5))
* **editor:** add Post-Recording Video Trimmer & Cut Tool ([#17](https://github.com/divmora/show-and-tell/issues/17)) ([f113451](https://github.com/divmora/show-and-tell/commit/f1134517819885d3b98587908d7d08b282a2a621))
* **react:** add drop-in React hooks and components package (@show-and-tell/react) ([#22](https://github.com/divmora/show-and-tell/issues/22)) ([96c43b1](https://github.com/divmora/show-and-tell/commit/96c43b1f061f221784e8f03f1af0f1edb186086a))
* **sdk:** add 16:9 Google Meet PiP webcam, Document PiP controls, and live embed generator ([5b8f5f5](https://github.com/divmora/show-and-tell/commit/5b8f5f526bf9a5584333ab338c6b8e2d892c5c77))
* **sdk:** add DOM session recording, fine-grained PII masking, and zoom player controls ([c0aced7](https://github.com/divmora/show-and-tell/commit/c0aced7fd5fbd314eae4fe1843851aa9297a1c1e))
* **storage:** add direct S3, R2, and Supabase presigned URL uploads with real-time progress ([601e9a8](https://github.com/divmora/show-and-tell/commit/601e9a84fb1229ab7f4bd6214cdfc1d1c89dbd76))
* **storage:** add IndexedDB auto-pruning & storage budget cap ([#20](https://github.com/divmora/show-and-tell/issues/20)) ([3f234a5](https://github.com/divmora/show-and-tell/commit/3f234a5dd2b7ee2d1faccbf8c7bd21f2d0b8d0b2))
* **theming:** add Custom Theming, White-Label Styling, and CSS Tokens ([#21](https://github.com/divmora/show-and-tell/issues/21)) ([dc794cc](https://github.com/divmora/show-and-tell/commit/dc794cc78b748b8ea4f6f6b72edb33fe2bc60dfd))
* **ux:** add Click Ripple Effect and Cursor Spotlight with toolbar toggle ([#14](https://github.com/divmora/show-and-tell/issues/14)) ([b40c83b](https://github.com/divmora/show-and-tell/commit/b40c83ba1773a24cf9ceb0b3fc13c8d85c97ff35))
* **ux:** add Pre-Recording 3-2-1 Countdown Overlay with skip and audio ticks ([#13](https://github.com/divmora/show-and-tell/issues/13)) ([978cf7a](https://github.com/divmora/show-and-tell/commit/978cf7a6290671d9d09a826a7a9320e1d2433d2d))


### Bug Fixes

* **ci:** ensure SDK types are built before linting and testing React package ([8fcaa53](https://github.com/divmora/show-and-tell/commit/8fcaa538775b83b9c95d3ae20d71bf35bf0cde7c))
* **deps:** upgrade multer to 2.3.0 and node to 26.8.1 ([8e2c3b8](https://github.com/divmora/show-and-tell/commit/8e2c3b872850aaef4ed0d4400edfd0a5cd2e35c8))
* **sdk:** add mobile getDisplayMedia capability detection and DOM fallback ([#11](https://github.com/divmora/show-and-tell/issues/11)) ([30eed60](https://github.com/divmora/show-and-tell/commit/30eed60835d60df5e6e47d27692f572012b51d26))


### Documentation

* **roadmap:** add living product roadmap and agent maintenance guidelines ([e2463f7](https://github.com/divmora/show-and-tell/commit/e2463f738f5da05ae1b917a18ac8bf6facca3115))
* **roadmap:** link roadmap capabilities to GitHub issues [#12](https://github.com/divmora/show-and-tell/issues/12) through [#22](https://github.com/divmora/show-and-tell/issues/22) ([690bfe6](https://github.com/divmora/show-and-tell/commit/690bfe6094f07313340438567f248c8e231970d0))
* standardize repo configs, roadmap deduplication, and release packaging ([1425fd7](https://github.com/divmora/show-and-tell/commit/1425fd7aabf268eb2c353d9ee134239ee0091bd8))


### Build System

* **ci:** upgrade Node.js target to 26 across workflows and Dockerfile ([2efd391](https://github.com/divmora/show-and-tell/commit/2efd391b3afd8543137c08978cb7843861dc48a0))

## [0.2.0](https://github.com/divmora/show-and-tell/compare/v0.1.0...v0.2.0) (2026-09-06)


### Features

* **demo:** add github repository navigation and footer links to playground ([0f5e832](https://github.com/divmora/show-and-tell/commit/0f5e8323ad36f0bf93ee42866b0bb03ea6d97b59))
* **demo:** add high-visibility top navigation bar and hero github action buttons ([9c0bb28](https://github.com/divmora/show-and-tell/commit/9c0bb28f0d353308c2d79da10f7cec0a357b6ac2))
* initialize repository with show-and-tell sdk, demo, and divmora workflows ([7dd18c9](https://github.com/divmora/show-and-tell/commit/7dd18c98b7c5fdd560b0c6bdea51f3666660c837))


### Documentation

* **demo:** add deepwiki integration, popular use cases, and seo metadata ([811b81c](https://github.com/divmora/show-and-tell/commit/811b81cf390bba44807bf39923565a643cd06fce))
