// Preserve the real 44 CSS-pixel minimum. Firefox can report an exact
// 44px target as 43.99999237060547 after floating-point coordinate subtraction.
// Only this tiny measurement uncertainty is allowed, and only when actual
// computed CSS min-height independently establishes the 44px floor.
export const MIN_TOUCH_HEIGHT=44;
export const GEOMETRY_EPSILON=0.00001;
export function meetsTouchTargetHeight(height,computedMinHeight){
 if(typeof height!=="number"||!Number.isFinite(height))return false;
 if(height>=MIN_TOUCH_HEIGHT)return true;
 if(height<MIN_TOUCH_HEIGHT-GEOMETRY_EPSILON)return false;
 if(typeof computedMinHeight!=="string"||!/^\d+(?:\.\d+)?px$/.test(computedMinHeight))return false;
 return Number.parseFloat(computedMinHeight)>=MIN_TOUCH_HEIGHT;
}
