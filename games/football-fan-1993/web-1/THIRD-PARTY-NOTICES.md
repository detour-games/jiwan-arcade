# Third-party notices

This application uses WPF UI and WPF UI Abstractions 4.3.0, by lepo.co / Leszek Pomianowski and contributors.
Source: https://github.com/lepoco/wpfui (package source commit 153baadeaf475875a81a4605881ca5c2dbe53972).

MIT License

Copyright (C) 2021-2026 Leszek Pomianowski and WPF UI Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

The self-contained distribution includes the Microsoft .NET runtime and WPF.
Microsoft's license and third-party notices are supplied alongside the executable
as `dotnet-LICENSE.txt` and `dotnet-ThirdPartyNotices.txt`.

## Color picker

PixiEditor.ColorPicker 3.4.2.3 and PixiEditor.ColorPicker.Models 1.0.11, by PixiEditor Organization, MIT licensed. Source: https://github.com/PixiEditor/ColorPicker, NuGet package source commit d754866c3dc446cc0a81dffa2df30257b7a57e43. Full supplied licenses are in docs/licenses.

Transitive dependency Microsoft.Xaml.Behaviors.Wpf 1.1.31 is MIT licensed. Source: https://github.com/microsoft/XamlBehaviorsWpf. The MIT text from the official repository (Copyright (c) 2015 Microsoft) is retained in docs/licenses.
# Source Han Serif SC Bold

思源宋体粗体，Copyright 2017–2022 Adobe，SIL Open Font License 1.1。
官方来源：https://github.com/adobe-fonts/source-han-serif 。原始字体、许可证和来源校验保存在 `assets/Fonts`；随应用嵌入分发，不需要系统安装。

## Football simulation design references

The football computation and tactical renderer are implemented in this repository.
No code or assets were copied from the reference projects. Design and license review:

- https://github.com/cfpperche/2d-soccer-ai (MIT): formation offsets, local movement and pass-lane geometry.
- https://github.com/yynakayama/soccer-tactics-board (MIT): normalized formation data and separate route overlays.
- https://github.com/LittleCaps/pass-advisor (MIT): frozen-state pass-lane inspection and intention visualization.
- https://github.com/tbleckert/football-simulator (MIT): separation of match engine and real-time presentation.
- https://github.com/Tobilion/footysim and https://github.com/michaelnares/Simple-Soccer: reviewed public descriptions; no confirmed license in the reviewed repository listing, so no source reused.

The shared pitch renderer reuses this game's existing R8 paper texture. Its simulation library has no WPF, game database, narrative or event-engine dependencies.

The open-play passing and shooting coefficients are fitted from events provided by Wyscout and published by Luca Pappalardo and Emanuele Massucco under CC BY 4.0. Data selection, transformations, attribution and validation are recorded in [the match tactics source notes](docs/sources/match-tactics.md).

## 3D match presentation

The vendored Three.js r180 ES modules are published by the three.js authors under the MIT License.
Upstream release: https://github.com/mrdoob/three.js/tree/r180/build . The modules and their license live in `src/FootballSim.Wpf/Pitch3D/vendor` and are copied to the application output.

The Microsoft Edge WebView2 SDK 1.0.4314.35 is distributed by Microsoft. Its SDK license is in `docs/licenses` and copied beside the renderer in the published build. The separate WebView2 Runtime uses Microsoft's distribution terms.

The photographic material maps in `src/FootballSim.Wpf/Pitch3D/materials` are Poly Haven CC0 assets. The source maps are Grass Ground diffuse, Asphalt Track diffuse, Concrete Floor diffuse, and Rough Linen OpenGL normal. See https://polyhaven.com/license for the asset license.

## User-provided match audio

The match whistle, crowd, ball contact, shot, tackle, save and goal-net sounds in
`samples/FootballFan1993/assets/audio/match` are copied from the user-provided
`FootballFan_Godot_Stage1.zip` (`football-fan-stage1/assets/sfx`). They are separate
from the public design-reference projects listed above. Source paths and SHA-256
checksums are recorded in `docs/sources/match-audio.json`; the source archive was provided by the user; the original file hashes remain in those notes.

## Daily illustrations

The restaurant background, transparent meal-setting atlas, city map,
and football television scene in `samples/FootballFan1993/assets/retro/daily`
were generated or edited with the built-in image generation tool. Final prompts,
input roles and saved paths are recorded in `docs/sources/daily-illustrations.json`.

