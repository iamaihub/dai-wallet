/** Launch reply that means the node has no Unreal binary. */
export function programLaunchNote(result) {
  if (result && result.need === 'unreal') {
    return { kind: 'unreal', version: String(result.version || '') };
  }
  return null;
}

/**
 * Metadata for a file that already exists on the node.
 * The body never carries file bytes.
 */
export function datasetMetadata(input) {
  const path = String(input?.path || '').trim();
  const title = String(input?.title || '').trim();
  const sensitivity = String(input?.sensitivity || '');
  if (!path || !title || !['local', 'leased', 'public'].includes(sensitivity)) {
    throw new Error('path, title, and sensitivity are required');
  }
  const body = {
    path,
    title,
    description: String(input.description || ''),
    sensitivity,
  };
  if (input.id) body.id = String(input.id).trim();
  if (Array.isArray(input.columns) && input.columns.length) body.columns = input.columns.map(String);
  if (input.infohash) body.infohash = String(input.infohash).trim();
  return body;
}
