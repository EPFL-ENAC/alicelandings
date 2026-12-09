# Changelog

## [1.1.1](https://github.com/EPFL-ENAC/alicelandings/compare/v1.1.0...v1.1.1) (2026-12-09)


### Bug Fixes

* **frontend:** add rel to the links that open a new tab ([58c0698](https://github.com/EPFL-ENAC/alicelandings/commit/58c0698d5e112412c9857ce1fd89fab1a363279c))

## [1.1.0](https://github.com/EPFL-ENAC/alicelandings/compare/v1.0.2...v1.1.0) (2026-12-08)


### Features

* **frontend:** migrate to Vue 3, Vuetify 4 and Vite ([6fd9af1](https://github.com/EPFL-ENAC/alicelandings/commit/6fd9af1ed7497a732aef87d2cd0e26952edd7c0e))


### Bug Fixes

* **data:** quote the paths in the processing script ([231ae01](https://github.com/EPFL-ENAC/alicelandings/commit/231ae01ae68305f6f1098278b3bf6a44a299b0cc))
* **data:** stop the processing script at the first failure ([5078b10](https://github.com/EPFL-ENAC/alicelandings/commit/5078b10d2252603ae99bec13a4bce2ce6ea83eba))
* **deps:** pin leaflet.pattern to a commit ([2fe5784](https://github.com/EPFL-ENAC/alicelandings/commit/2fe57849965631795daf6ad0fe094692bc7753e4))
* **deps:** upgrade vulnerable dependencies ([001a242](https://github.com/EPFL-ENAC/alicelandings/commit/001a2427e62c5aa7c4cc9528f2ea0187c46c7200))
* **docker:** pin base images, add security headers, disable directory listing ([aa6694b](https://github.com/EPFL-ENAC/alicelandings/commit/aa6694badf120787e395668080a5cd3204e6275e))
* **docker:** upgrade the Alpine packages of the nginx image ([0efeef2](https://github.com/EPFL-ENAC/alicelandings/commit/0efeef27bb83cbd1e92666fb4d62df5980149cbe))
* **frontend:** add a Content-Security-Policy to nginx ([ceeef80](https://github.com/EPFL-ENAC/alicelandings/commit/ceeef8015dfe95cb16b5fcecbea3049da396d9e8))
* **frontend:** escape feature properties in map popups and labels ([b71bb10](https://github.com/EPFL-ENAC/alicelandings/commit/b71bb101010ed365c6582ede818d5e4eb676da45))
* **frontend:** keep a text literal of an SLD filter as text ([4d57227](https://github.com/EPFL-ENAC/alicelandings/commit/4d57227f73c3f6a549f60074ca1de2f8a70e4114))
* **frontend:** keep loading the other layers when one layer fails ([4d521d7](https://github.com/EPFL-ENAC/alicelandings/commit/4d521d77e349ca373ada919250b2bc50ccdb7bb4))
* **frontend:** keep map items out of deep reactivity ([42c6c67](https://github.com/EPFL-ENAC/alicelandings/commit/42c6c67078d058cd480b6167e52500e4c8a0b8d8))


### Performance Improvements

* **frontend:** load the raster libraries at first use ([bbab934](https://github.com/EPFL-ENAC/alicelandings/commit/bbab934e5a76ce5ea57f21bdfee2b1dd19f41ae3))

## [1.0.1](https://github.com/EPFL-ENAC/alicelandings/compare/v1.0.0...v1.0.1) (2025-01-16)


### Bug Fixes

* **ghactions:** fix ci after branch renaming ([307a78f](https://github.com/EPFL-ENAC/alicelandings/commit/307a78fcf8d1b683101c59c90c952cedd88f2739))
* **ghactions:** fix ci/cd for k8s ([cdccc53](https://github.com/EPFL-ENAC/alicelandings/commit/cdccc539f038e3bb50fd367ea19ecceb8dee634b))

## 1.0.0 (2023-05-25)


### Features

* **about:** add alice link ([14cad11](https://github.com/EPFL-ENAC/alicelandings/commit/14cad11ad7ee882a8ad0097f4a592272d16259f4))
* add popup indication ([91abf04](https://github.com/EPFL-ENAC/alicelandings/commit/91abf04f95759daf4b25e0b0ffb2da75d3abe602))
* change mobile breakpoint to xs [#22](https://github.com/EPFL-ENAC/alicelandings/issues/22) ([ea4d4e5](https://github.com/EPFL-ENAC/alicelandings/commit/ea4d4e53da9dc07634822d5ef7c717597a587b92))
* **frontend:** update mobility text ([290cb0b](https://github.com/EPFL-ENAC/alicelandings/commit/290cb0b23a0ce7256240c22da1ab2430e0f71e80))
* migrate to composition api ([c520d5a](https://github.com/EPFL-ENAC/alicelandings/commit/c520d5a7ff135141fa8b049682d4a92e93acae86))
* **mobile:** add warning when mobile ([5f56a31](https://github.com/EPFL-ENAC/alicelandings/commit/5f56a31902bc1ea73ff3cb595c7bd1ca078346a7))
* **tutorial:** add intro dialog ([06a3921](https://github.com/EPFL-ENAC/alicelandings/commit/06a392165c5d359e7fc958f9ec0b55c7c57d6c51))
* **tutorial:** add tutorial button + dialog ([ecaa8e8](https://github.com/EPFL-ENAC/alicelandings/commit/ecaa8e865a7d5d9a2194c3a293cb99acb080e9b9))
* **tutorial:** add vimeo videos ([b622f41](https://github.com/EPFL-ENAC/alicelandings/commit/b622f4118fa3e357db217808e89b472b92fe7659))
* **tutorial:** change tooltip background + add spaces between videos ([01c8e44](https://github.com/EPFL-ENAC/alicelandings/commit/01c8e4461dfc4eb0e876b7eb2bb2f64cbe28ed67))
* update dependencies ([747540a](https://github.com/EPFL-ENAC/alicelandings/commit/747540ac2be866cff94a72470614f13d62542619))
* update partenaire geneve ([6e2df28](https://github.com/EPFL-ENAC/alicelandings/commit/6e2df28de92784b843865fbfbd26452b91db8134))
* urbtrees init ([b66462a](https://github.com/EPFL-ENAC/alicelandings/commit/b66462a1bb13dc0b2baee30aa27ec5b057ebe2f4))
* **urbtrees:** add back sitg tree isolé ([89b7941](https://github.com/EPFL-ENAC/alicelandings/commit/89b79412790ebac0e7f8e2334636c3b80fa36bb9))
* **urbtrees:** add first draft with workingn lyaer ([e966a60](https://github.com/EPFL-ENAC/alicelandings/commit/e966a60b8ac875d2bc7f2241b3d9924b054bfcb6))
* **urbtrees:** add layer and legend ([e255301](https://github.com/EPFL-ENAC/alicelandings/commit/e2553010d6d8a78ce2b7831e3ac06c052f2fc3d1))
* **urbtrees:** SIPV_ICA_ARBRE_ISOLE ([eeb6559](https://github.com/EPFL-ENAC/alicelandings/commit/eeb6559ef11a05e88edfa8892d5e11159f3398af))
* WmsMapItem ([1a21d85](https://github.com/EPFL-ENAC/alicelandings/commit/1a21d85197016ebc789f750d79c05c5590d15bb7))


### Bug Fixes

* add service worker update ([8ab43bc](https://github.com/EPFL-ENAC/alicelandings/commit/8ab43bcf4884aba092ab2bf66d1f148461cb8093))
* add workbox options ([06a0afe](https://github.com/EPFL-ENAC/alicelandings/commit/06a0afed339d04016e13e70bc1333bbe4e1c03fc))
* altitude with rxjs ([b4a7852](https://github.com/EPFL-ENAC/alicelandings/commit/b4a7852b16e8f6108640e89e982470c5062b12b4))
* move welcome dialog to root [#23](https://github.com/EPFL-ENAC/alicelandings/issues/23) ([a6cfa79](https://github.com/EPFL-ENAC/alicelandings/commit/a6cfa797c160a9ce8fb64e17002fbd6fb750750c))
* **urbtrees:** remove urbtrees from app ([5a08ae8](https://github.com/EPFL-ENAC/alicelandings/commit/5a08ae8af6c36eee3db703c96ff74d19d1f72001))

## [0.2.0](https://github.com/EPFL-ENAC/alicelandings/compare/root-v0.1.0...root-v0.2.0) (2022-10-10)


### Features

- **urbtrees:** page removed, see now trees at [urbtrees.epfl.ch](https://urbtrees.epfl.ch)

## [0.2.0](https://github.com/EPFL-ENAC/alicelandings/compare/root-v0.1.0...root-v0.2.0) (2022-10-10)

### Features

- **frontend:** update mobility text ([290cb0b](https://github.com/EPFL-ENAC/alicelandings/commit/290cb0b23a0ce7256240c22da1ab2430e0f71e80))
- urbtrees init ([b66462a](https://github.com/EPFL-ENAC/alicelandings/commit/b66462a1bb13dc0b2baee30aa27ec5b057ebe2f4))
- **urbtrees:** SIPV_ICA_ARBRE_ISOLE ([eeb6559](https://github.com/EPFL-ENAC/alicelandings/commit/eeb6559ef11a05e88edfa8892d5e11159f3398af))
- WmsMapItem ([1a21d85](https://github.com/EPFL-ENAC/alicelandings/commit/1a21d85197016ebc789f750d79c05c5590d15bb7))

### Bug Fixes

- altitude with rxjs ([b4a7852](https://github.com/EPFL-ENAC/alicelandings/commit/b4a7852b16e8f6108640e89e982470c5062b12b4))
