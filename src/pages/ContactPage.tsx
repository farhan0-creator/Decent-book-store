import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { applySeo, buildBreadcrumbSchemaNode } from '../utils/seo';
import { isValidEmail } from '../utils/discovery';

const FAQS = [
  {
    q: 'How can I order a book from Decent Book Store?',
    a: 'Click "Buy (COD)" on any book card or on its book detail page to place a Cash on Delivery (COD) order. You pay in cash when the physical book arrives at your doorstep.',
  },
  {
    q: 'Can I read or download eBooks or PDFs on Decent Book Store?',
    a: 'No. Decent Book Store focuses on editorial book discovery, curated reading lists, and Cash on Delivery physical book orders — not PDF viewers or digital eBook downloads.',
  },
  {
    q: 'Do I need an account to browse or save books?',
    a: 'No registration is required to explore books, browse categories, use recommendations, or place a COD order. Signing in lets you sync your library and custom reading lists across devices.',
  },
  {
    q: 'What educational and regional categories are available?',
    a: 'Alongside literature, history, and science, we feature Indian Magazines, Indian & International Novels, SSC Books, CBSE Books, NCERT Books, NEET Books, and Telangana Education Books.',
  },
];

export const ContactPage: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const origin = window.location.origin;
    applySeo({
      title: 'Contact & Frequently Asked Questions',
      description: 'Get in touch with Decent Book Store for support, catalog inquiries, or editorial corrections.',
      canonicalPath: '/contact',
      schema: [
        {
          '@type': 'FAQPage',
          mainEntity: FAQS.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        },
        buildBreadcrumbSchemaNode(origin, [
          { name: 'Home', path: '/' },
          { name: 'Contact & FAQ', path: '/contact' },
        ]),
      ],
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setStatus('error');
      setFeedback('Please enter your name.');
      return;
    }
    if (!isValidEmail(email)) {
      setStatus('error');
      setFeedback('Please enter a valid email address.');
      return;
    }
    if (subject.trim().length < 3 || message.trim().length < 10) {
      setStatus('error');
      setFeedback('Please include a subject and a message of at least 10 characters.');
      return;
    }

    setStatus('submitting');
    try {
      const res = await apiFetch<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      setStatus('success');
      setFeedback(res.message);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err: any) {
      setStatus('error');
      setFeedback(err.message || 'Unable to send message.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="mb-10">
        <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Support &amp; Inquiries</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
          Contact Us
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#4A463F] max-w-2xl">
          Questions about catalog curation, account support, or book suggestions? Send us a note below.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 bg-white border border-[#E2DDD3] rounded-2xl p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1917] mb-5">Send a Message</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-medium text-[#4A463F] mb-1.5">
                  Full Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-[#4A463F] mb-1.5">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="block text-xs font-medium text-[#4A463F] mb-1.5">
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-medium text-[#4A463F] mb-1.5">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                className="w-full p-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={status === 'submitting'}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#1F4E46] text-white text-sm font-semibold hover:bg-[#173B35] disabled:opacity-60"
            >
              {status === 'submitting' ? 'Sending...' : 'Submit Inquiry'}
            </button>

            {status === 'success' && (
              <p className="text-sm text-[#1F4E46] font-medium inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{feedback}</span>
              </p>
            )}
            {status === 'error' && <p className="text-sm text-[#B91C1C] font-medium">{feedback}</p>}
          </form>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[#1A1917]">Store &amp; Direct Support</h2>
            <div className="space-y-3 text-sm text-[#4A463F]">
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#1F4E46] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#787268]">Phone / WhatsApp</p>
                  <a href="tel:+918688251268" className="font-semibold text-[#1A1917] hover:text-[#1F4E46]">
                    +91 8688251268
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#1F4E46] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#787268]">Email</p>
                  <a href="mailto:mohammednizam7290@gmail.com" className="font-medium text-[#1A1917] hover:text-[#1F4E46]">
                    mohammednizam7290@gmail.com
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#1F4E46] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#787268]">Store Address</p>
                  <p className="text-sm text-[#1A1917] leading-relaxed">
                    17-2-893, Milad Rd, Phool Bagh, Parinda, Madannapet Colony, Hyderabad, Telangana 500023.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[#1A1917]">Frequently Asked Questions</h2>
            {FAQS.map((item) => (
              <details key={item.q} className="group border-b border-[#EFECE5] pb-3 last:border-none last:pb-0">
                <summary className="cursor-pointer text-sm font-semibold text-[#1A1917] list-none flex items-center justify-between gap-2">
                  <span>{item.q}</span>
                  <span className="text-[#787268] group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2 text-xs text-[#4A463F] leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
