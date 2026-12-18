# Native chat preview example

This branch holds the screenshots and a small example plugin for the proposed `contributes.chatBlocks` extension. The example uses fixture data. It requires a desktop build that includes the extension.

1. With [WABT](https://github.com/WebAssembly/wabt) installed, run `wat2wasm timeline/timeline.wat -o timeline/timeline.wasm` to rebuild the included module.
2. Load the `timeline` folder as a development plugin in Orca. Enable it.
3. Ask the assistant to reproduce this fenced block in a native chat reply.

````markdown
```timeline
          {note:0 s}                  {note:10 s}  {note:12 s}
          {note:╷────────────────────╷─────╷}
Client    {warn:█████████████████████}     timeout
Handler   {ok:███████████████████████████}   200 OK
Retry                          {error:└─────▶ duplicate}
```
````

Check **Code** and **Preview**, then copy the block in preview mode. The copied source still contains all the labels. Disable the plugin to restore the normal code block.

| Before | After |
| --- | --- |
| ![Plain fenced timeline](before.png) | ![Timeline preview](after.png) |

[Light theme](light.png)
