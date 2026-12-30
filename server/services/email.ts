
import nodemailer from 'nodemailer';
import { storage } from '../storage';
import { activityBetween, buildSummaryHtml, summaryStart } from './dailySummary';

interface EmailService {
  sendDailyChatSummary(userId: string): Promise<boolean>;
}

export class GmailEmailService implements EmailService {
  private transporter?: nodemailer.Transporter;

  constructor() {
    if (process.env.GMAIL_USER && process.env.GMAIL_PASSWORD) {
      this.transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_PASSWORD // Use app password, not regular password
        }
      });
    }
  }

  async sendDailyChatSummary(userId: string): Promise<boolean> {
    try {
      if (!this.transporter) {
        console.log('Gmail credentials not configured. Email content would be sent via Gmail SMTP');
        return false;
      }

      const user = await storage.getUser(userId);
      if (!user) {
        console.error('User not found for email summary:', userId);
        return false;
      }

      // Summaries and safety alerts go to the parent when a parent email is
      // on file; the student's own address is only a fallback.
      const recipient = user.parentEmail || user.email;
      if (!recipient) {
        console.log(`No parent or student email on file for ${user.name}; skipping daily summary.`);
        return false;
      }

      // Cover everything since the last summary, by message time, so nothing
      // falls between two runs and continued chats are included.
      const now = new Date();
      const since = summaryStart(await storage.getLastSummaryAt(userId), now);
      const chats = [];
      for (const chat of await storage.getChats(userId)) {
        chats.push({ chat, messages: await storage.getMessages(chat.id) });
      }

      const emailContent = buildSummaryHtml(user, activityBetween(chats, since, now));
      if (!emailContent) {
        console.log('No new activity for user:', user.name);
        await storage.setLastSummaryAt(userId, now);
        return true; // Not an error, just no content to send
      }

      const mailOptions = {
        from: process.env.GMAIL_USER,
        to: recipient,
        subject: `📚 ${user.name}'s Learning Summary - ${now.toDateString()}`,
        html: emailContent,
      };

      await this.transporter.sendMail(mailOptions);
      // Only after a successful send: a failed one is covered by the next run.
      await storage.setLastSummaryAt(userId, now);
      console.log(`Daily summary email sent successfully to ${recipient} via Gmail SMTP`);
      return true;

    } catch (error) {
      console.error('Error sending daily summary email via Gmail:', error);
      return false;
    }
  }
}

export class MockEmailService implements EmailService {
  async sendDailyChatSummary(userId: string): Promise<boolean> {
    const user = await storage.getUser(userId);
    console.log(`Mock email: Daily summary would be sent to ${user?.email} for user ${user?.name}`);
    return true;
  }
}

export const emailService = (process.env.GMAIL_USER && process.env.GMAIL_PASSWORD)
  ? new GmailEmailService() 
  : new MockEmailService();
