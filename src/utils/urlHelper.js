const MODULE3_BASE_URL = 'http://localhost:3000';

export const convertGCSUrl = (url) => {
  if (!url) return null;
  
  // If it's already a blob or local path (e.g. from file input)
  if (url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }

  if (url.startsWith("gs://")) {
    return url.replace("gs://", "https://storage.googleapis.com/");
  }

  // If it's already an absolute URL, return it
  if (url.startsWith('http')) {
    return url;
  }

  // If it's a relative storage path, point it to our backend proxy
  if (url.search(/Landparcel-documents|onboarding_tools_data/) !== -1 || !url.startsWith("http")) {
    // Clean leading slash if any
    const cleanPath = url.replace(/^\//, '');
    return `${MODULE3_BASE_URL}/${cleanPath}`;
  }

  return url;
};
