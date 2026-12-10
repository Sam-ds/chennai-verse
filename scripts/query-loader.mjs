export async function resolve(specifier, context, nextResolve) {
  // The browser modules use ?v= cache-busting; Node needs the plain path.
  const clean = specifier.includes('?v=') ? specifier.split('?v=')[0] : specifier;
  return nextResolve(clean, context);
}
