<div align="center">
  <h1>VKxd Launcher</h1>
  <p>A Windows game-library launcher with independent desktop implementations.</p>
  <p>
    <a href="https://github.com/katakishi0/launchek/tree/electron">Electron source</a>
    · <a href="https://github.com/katakishi0/launchek/tree/native-windows">Native Windows (WPF / C#)</a>
    · <a href="https://github.com/katakishi0/launchek/tree/native-python">Native Python (PySide6)</a>
  </p>
  <p><a href="https://github.com/katakishi0/launchek/issues">Report an issue</a></p>
</div>

`main` is the repository overview branch. Application source code and implementation-specific build instructions live in the independent branches linked above.

## Available variants

| Variant | Branch | Implementation | What to expect |
|---|---|---|---|
| Electron | [`electron`](https://github.com/katakishi0/launchek/tree/electron) | Electron, Vite, JavaScript | Desktop shell and browser development preview. See its README for requirements, commands, scope, and current CI artifacts. |
| Native Windows | [`native-windows`](https://github.com/katakishi0/launchek/tree/native-windows) | C# / WPF / .NET | Windows-native desktop application. See its README for source, build, tests, and Windows workflow details. |
| Native Python | [`native-python`](https://github.com/katakishi0/launchek/tree/native-python) | Python / PySide6 | Windows-native desktop application. See its README for source, build, tests, and Windows workflow details. |

All variants are intended to provide a Brazilian Portuguese interface and a manually managed game library that starts empty. Their feature sets and safeguards differ; consult each branch's README rather than assuming feature parity. Graphics-layer options do not establish compatibility or performance. Replacing game DLLs can violate game terms, trigger anti-cheat, or result in a suspension or ban; review the game's rules and use such operations only when explicitly permitted.

## Source and redistribution

This repository overview does not grant a project-wide license. Check the applicable branch and upstream dependency licenses, and contact the repository owner before redistributing VKxd Launcher.
