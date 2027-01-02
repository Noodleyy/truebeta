# three.js draws the figure of a stretch

The explanation of a stretch shows a body of glass that does it, which the athlete can turn, with the muscles inside (decided in [Explaining a stretch, with a figure of our own](https://github.com/Noodleyy/truebeta/issues/208)). **three.js** draws it: a new production dependency of about 135 kB gzipped. It is a chunk of its own, loaded only when a figure shows, and in the offline cache like every chunk. It needs nothing that the CSP forbids. A device that cannot draw it gets the text alone.

Where the muscles run is ours, with the attachments and volumes of the hip and leg muscles from a measured body model (MIT). The licence texts of both are in `public/licences.txt`, which no screen links to.

## Considered Options

- **Our own projection of the 3D figure onto SVG**: about 2 kB instead of 135 kB, and as fast on a slowed CPU. Rejected: a clear body with muscles inside it needs a depth buffer, transparency, light and shadow, which we would have to write and keep ourselves.
- **A flat, still picture beside each step**: Rejected, because it does not show the movement, and cannot be turned.
- **Videos or pictures of others**: none of the course's may be used, and they would be far larger.

## Consequences

- The figure is tried only by hand for how it looks: no test compares pictures.
- A browser keeps only a few WebGL contexts, so every sheet gives its context back when it closes, and all small pictures come from one.
- How much battery it takes is not known.
