// Minimal state for calling a form hook without rendering it. Mock React's
// useState and useRef with these and call the hook again to read the new state.
let states = [];
let index = 0;

export const useState = (initial) => {
  const i = index++;
  if (i >= states.length) states.push(initial);
  return [states[i], (value) => (states[i] = value)];
};

export const useRef = (initial) => useState({ current: initial })[0];

// Returns a function that "renders" the hook with the state it has so far.
export const mountHook = (callHook) => {
  states = [];
  return () => {
    index = 0;
    return callHook();
  };
};
