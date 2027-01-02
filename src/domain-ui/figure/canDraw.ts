/** Whether the browser knows the kind of picture that the figure is drawn with. */
export const canDraw = () => typeof WebGL2RenderingContext !== 'undefined'
