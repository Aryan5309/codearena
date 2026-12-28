import apiClient from './api';

export async function submitSupportMessage({ name, subject, message, website = '' }) {
  const trimmedName = (name || '').trim();
  const trimmedSubject = (subject || '').trim();
  const trimmedMessage = (message || '').trim();

  if (trimmedName.length < 2 || trimmedName.length > 100) {
    throw new Error('Name must be between 2 and 100 characters.');
  }
  if (trimmedSubject.length < 3 || trimmedSubject.length > 150) {
    throw new Error('Subject must be between 3 and 150 characters.');
  }
  if (trimmedMessage.length < 10 || trimmedMessage.length > 4000) {
    throw new Error('Message must be between 10 and 4000 characters.');
  }

  try {
    const response = await apiClient.post(
      '/api/support/contact',
      {
        name: trimmedName,
        subject: trimmedSubject,
        message: trimmedMessage,
        website,
      },
      { timeout: 25000, withCredentials: true },
    );
    return response.data;
  } catch (error) {
    const status = error.response?.status;
    if (status === 400) {
      throw new Error(error.response?.data?.message || 'Please check your message fields and try again.');
    }
    if (status === 429) {
      throw new Error(
        error.response?.data?.message ||
          'Too many support messages sent. Please wait a few minutes and try again.',
      );
    }
    throw new Error('Unable to send your message right now. Please try again later.');
  }
}
