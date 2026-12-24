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
    const keywords = `${mockTestData.subject} ${mockTestData.section}`;

    // Upsert a <meta> tag (create if missing, otherwise update its content)
    const setMeta = (attr: string, key: string, value: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    setMeta('name', 'description', description || keywords);
    setMeta('name', 'keywords', keywords);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description || keywords);

    document.title = title;
  }, [mockTestData]);

  return { mockTestData, loading, error };
};