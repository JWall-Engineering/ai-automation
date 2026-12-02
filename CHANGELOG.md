# Changelog

## [0.6.0](https://github.com/JWall-Engineering/ai-automation/compare/v0.5.0...v0.6.0) (2026-12-02)


### Features

* **environment:** block repository skills, agents and mcp servers through managed settings ([#74](https://github.com/JWall-Engineering/ai-automation/issues/74)) ([716d8ab](https://github.com/JWall-Engineering/ai-automation/commit/716d8ab059404e86c035c8bfa75d22d3811200aa))
* **sync:** accept a secrets environment that deploys from the default branch alone ([#82](https://github.com/JWall-Engineering/ai-automation/issues/82)) ([aa8c0b2](https://github.com/JWall-Engineering/ai-automation/commit/aa8c0b281a83a209f0db62360f65b2224fafa8e7))
* **sync:** accept the hub's prod-rollout environment without a reviewer ([#99](https://github.com/JWall-Engineering/ai-automation/issues/99)) ([bfed96a](https://github.com/JWall-Engineering/ai-automation/commit/bfed96ad4a75a0ee4fefc9d98b479fbfbdb2b18c))

## [0.5.0](https://github.com/JWall-Engineering/ai-automation/compare/v0.4.0...v0.5.0) (2026-12-01)


### Features

* **actions:** forbid changing claude config files unless the task is about them ([#66](https://github.com/JWall-Engineering/ai-automation/issues/66)) ([48388e9](https://github.com/JWall-Engineering/ai-automation/commit/48388e99a64c8a9fad695ffd3e280b17f2a1cc8c))
* **environment:** turn off repository hooks and claude.md through managed settings ([#71](https://github.com/JWall-Engineering/ai-automation/issues/71)) ([77ab5c3](https://github.com/JWall-Engineering/ai-automation/commit/77ab5c3b1cf5881ae3848fc0c835847a55903cfd))

## [0.4.0](https://github.com/JWall-Engineering/ai-automation/compare/v0.3.0...v0.4.0) (2026-12-01)


### Features

* **actions:** add claude-refine to turn a rough issue into a complete one ([#48](https://github.com/JWall-Engineering/ai-automation/issues/48)) ([1202a56](https://github.com/JWall-Engineering/ai-automation/commit/1202a56b22e8cc4eec33c16be9b0f509e2bdb103))
* **actions:** flag a model that differs from the config ([#36](https://github.com/JWall-Engineering/ai-automation/issues/36)) ([4d05f9b](https://github.com/JWall-Engineering/ai-automation/commit/4d05f9bdb403c47d2938cbbf888bb4919cc80682))
* **actions:** leave issues refined by claude-refine unassigned ([#57](https://github.com/JWall-Engineering/ai-automation/issues/57)) ([1d6b689](https://github.com/JWall-Engineering/ai-automation/commit/1d6b68960b85dc87c9066fde33fbcf21e5e3e0c8))


### Bug Fixes

* **routine:** stop sessions from following the pull requests they open ([#58](https://github.com/JWall-Engineering/ai-automation/issues/58)) ([6194bc8](https://github.com/JWall-Engineering/ai-automation/commit/6194bc825206eee56cea26096f10e7b45c5fd6f0))

## [0.3.0](https://github.com/JWall-Engineering/ai-automation/compare/v0.2.0...v0.3.0) (2026-12-01)


### Features

* **actions:** assign the agent to the item it works on ([#32](https://github.com/JWall-Engineering/ai-automation/issues/32)) ([3880951](https://github.com/JWall-Engineering/ai-automation/commit/38809512a7a1eeed8ae45e6f19c437511051104c))
* **actions:** name each board, explain it, and let a run stop as blocked ([#33](https://github.com/JWall-Engineering/ai-automation/issues/33)) ([bf2c604](https://github.com/JWall-Engineering/ai-automation/commit/bf2c6043f5dd8e5b121f8021de6c482fc3c6b179))
* **actions:** pin the effort and end every post with how the run ran ([#30](https://github.com/JWall-Engineering/ai-automation/issues/30)) ([31cad3d](https://github.com/JWall-Engineering/ai-automation/commit/31cad3d06e37cfb70828a2e32b518d37c6e8c6b1))


### Bug Fixes

* **actions:** use only the github calls the cloud proxy allows ([#24](https://github.com/JWall-Engineering/ai-automation/issues/24)) ([4a655de](https://github.com/JWall-Engineering/ai-automation/commit/4a655ded2a1037fdf29284f7e6b43795bc659e3b))

## [0.2.0](https://github.com/JWall-Engineering/ai-automation/compare/v0.1.0...v0.2.0) (2026-12-01)


### Features

* **actions:** add the run protocol and the four actions ([#9](https://github.com/JWall-Engineering/ai-automation/issues/9)) ([e346b2b](https://github.com/JWall-Engineering/ai-automation/commit/e346b2b3c73afaa6b07c6431484af9cb957916f6))
* **actions:** link the session from the status comment and keep comments brief ([#12](https://github.com/JWall-Engineering/ai-automation/issues/12)) ([5cc974e](https://github.com/JWall-Engineering/ai-automation/commit/5cc974e266000a824f6bbba79258dcd6b452ee3a))
* **routine:** add the prompt and the routine bodies ([#8](https://github.com/JWall-Engineering/ai-automation/issues/8)) ([f912ed6](https://github.com/JWall-Engineering/ai-automation/commit/f912ed66a0c8fafe307c56f1095b11e1762ec1e5))
* **sync:** add the configuration and the onboarding scripts ([#6](https://github.com/JWall-Engineering/ai-automation/issues/6)) ([8cbf349](https://github.com/JWall-Engineering/ai-automation/commit/8cbf3498537907ac9540a50546e844fbd9fc7adc))
* **sync:** add the sync skill ([#10](https://github.com/JWall-Engineering/ai-automation/issues/10)) ([25c0e6e](https://github.com/JWall-Engineering/ai-automation/commit/25c0e6e506ae86522ccfefb32a9c21b8003ff992))
* **sync:** name the cloud environment ([#21](https://github.com/JWall-Engineering/ai-automation/issues/21)) ([ae2e930](https://github.com/JWall-Engineering/ai-automation/commit/ae2e930008cd4dfb7741e5d8a0c63fd56d9a1d7a))


### Bug Fixes

* **actions:** refuse forks, read the rules from the default branch and pin the task text ([#15](https://github.com/JWall-Engineering/ai-automation/issues/15)) ([def2b5f](https://github.com/JWall-Engineering/ai-automation/commit/def2b5f581b8548fab37e4734c961c4631d2fdee))
* **routine:** start a pull request run only for the owner's and the agent's pull requests ([#16](https://github.com/JWall-Engineering/ai-automation/issues/16)) ([c3f1af7](https://github.com/JWall-Engineering/ai-automation/commit/c3f1af791a8b67e348369dce6ecdf630f8cfba8d))
* **sync:** grant access after the gates and turn a routine off where a check fails ([#14](https://github.com/JWall-Engineering/ai-automation/issues/14)) ([ddc59cc](https://github.com/JWall-Engineering/ai-automation/commit/ddc59cc87a92b282f68c1537c828fcfe7325d513))

## 0.1.0 (2026-11-30)


### Features

* **environment:** add the cloud environment's setup script ([#3](https://github.com/JWall-Engineering/ai-automation/issues/3)) ([4166787](https://github.com/JWall-Engineering/ai-automation/commit/4166787200423309a0e9c1c6f0553e39fc54fe46))
