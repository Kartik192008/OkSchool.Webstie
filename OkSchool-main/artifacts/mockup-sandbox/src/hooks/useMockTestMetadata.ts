import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

// Mock function to fetch mock test data from the backend
// Replace this with actual API call to fetch mock test data
const fetchMockTestData = async (id: string): Promise<any> => {
  const response = await fetch(`/api/mock-tests/${id}`);
  if (!response.ok) {
    throw new Error('Failed to fetch mock test data');
  }
  return response.json();
};

// Custom hook to inject metadata into the page
export const useMockTestMetadata = () => {
  const { id } = useParams<{ id: string }>();
  const [mockTestData, setMockTestData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        if (!id) return;
        const data = await fetchMockTestData(id);
        setMockTestData(data);
      } catch (err) {
        setError('Failed to load mock test data');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [id]);

  useEffect(() => {
    if (!mockTestData) return;

    // Inject metadata into the page
    const title = mockTestData.title || 'Mock Test';
    const description = mockTestData.description || '';
    const keywords = mockTestData.subject + ' ' + mockTestData.section;

    // Set meta tags
    document.title = title;

    const metaDescription = description ?
      `<meta name="description" content="${description}" />`:
      `<meta name="description" content="${keywords}" />`;

    const metaKeywords = keywords ?
      `<meta name="keywords" content="${keywords}" />`:
      `<meta name="keywords" content="" />`;

    const metaOgTitle = title ?
      `<meta property="og:title" content="${title}" />`:
      `<meta property="og:title" content="Mock Test" />`;

    const metaOgDescription = description ?
      `<meta property="og:description" content="${description}" />`:
      `<meta property="og:description" content="${keywords}" />`;

    document.querySelector('head')?.appendChild(document.createElement('meta').setAttribute('name', 'description').setAttribute('content', description || keywords));
    document.querySelector('head')?.appendChild(document.createElement('meta').setAttribute('name', 'keywords', keywords));

    document.querySelector('head')?.appendChild(document.createElement('meta').setAttribute('property', 'og:title', title));
    document.querySelector('head')?.appendChild(document.createElement('meta').setAttribute('property', 'og:description', description || keywords));

    // Ensure the title and description are set
    if (!document.querySelector('title')) {
      const titleElement = document.createElement('title');
      titleElement.textContent = title;
      document.head?.appendChild(titleElement);
    }
  }, [mockTestData]);

  return { mockTestData, loading, error };
};