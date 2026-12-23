// Import necessary libraries
import { Anthropic } from '@anthropic-ai/sdk';
import fetch from 'node-fetch';

// Initialize the Anthropic client with the API key
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY, // Ensure the API key is set in your environment
});

// Function to generate content using Claude Code
async function generateContent(prompt: string): Promise<string> {
  try {
    const response = await anthropic.messages.create({
      model: 'claude-haiku-5-5', // Use the latest Haiku model for faster responses
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    });

    return response.content[0].text;
  } catch (error) {
    console.error('Error generating content:', error);
    throw error;
  }
}

// Function to publish the reference note via the API
async function publishReferenceNote(noteData: {
  title: string;
  content: string;
  description: string;
  subject: string;
  section: string;
  keywords?: string;
}): Promise<void> {
  try {
    const response = await fetch('http://localhost:3000/api/reference-notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Add authorization header if admin authentication is required
        // 'Authorization': 'Bearer YOUR_ADMIN_TOKEN',
      },
      body: JSON.stringify(noteData),
    });

    if (!response.ok) {
      throw new Error(`Failed to publish reference note: ${response.statusText}`);
    }

    console.log('Reference note published successfully!');
  } catch (error) {
    console.error('Error publishing reference note:', error);
  }
}

// Main function to run the content generation and publishing
async function main() {
  const topic = 'Ray Optics'; // Example topic
  const subject = 'Physics'; // Example subject
  const section = 'Class 12'; // Example section

  const prompt = `Write a comprehensive, SEO-friendly reference note on the topic "${topic}" for "${subject}" standard "${section}". Include key formulas, explanations, and practical applications suitable for students preparing for exams. Make sure it reads like a high-quality blog post.`;

  console.log('Generating content...');
  const content = await generateContent(prompt);

  const noteData = {
    title: `${topic} - Complete Reference Notes & Formulas`,
    content,
    description: `Detailed reference notes on ${topic} covering essential formulas, concepts, and applications for ${subject} ${section} students.`,
    subject,
    section,
    keywords: `${topic}, ${subject}, ${section}, Notes, Formulas, SEO`,
  };

  console.log('Publishing content...');
  await publishReferenceNote(noteData);
}

// Run the script
main();