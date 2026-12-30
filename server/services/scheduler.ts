import { storage } from '../storage';
import { GmailEmailService } from './email';

/** The next 8 PM after `now`, in the server's time zone (the TZ environment variable). */
export function nextRunAt(now: Date): Date {
  const next = new Date(now);
  next.setHours(20, 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return next;
}

// Simple scheduler that runs daily email summaries
// In production, this could be replaced with a proper cron job
export function startEmailScheduler() {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_PASSWORD) {
    console.log('Email scheduler not started - Gmail credentials not provided');
    return;
  }

  const emailService = new GmailEmailService();
  
  // Function to send daily summaries to all users
  const sendDailySummaries = async () => {
    try {
      console.log('Starting daily email summary job...');
      const users = await storage.getAllUsers();
      
      let sentCount = 0;
      let errorCount = 0;
      
      for (const user of users) {
        try {
          const success = await emailService.sendDailyChatSummary(user.id);
          if (success) {
            sentCount++;
          } else {
            errorCount++;
          }
        } catch (error: any) {
          console.error(`Failed to send email to user ${user.name}:`, error);
          errorCount++;
        }
      }
      
      console.log(`Daily email summary job completed. Sent: ${sentCount}, Errors: ${errorCount}`);
    } catch (error) {
      console.error('Daily email summary job failed:', error);
    }
  };

  // Schedule each run from the clock rather than every 24 hours, so the time
  // stays at 8 PM when daylight saving starts or ends.
  const scheduleDaily = () => {
    const now = new Date();
    const scheduled = nextRunAt(now);
    console.log(`Next daily email summary scheduled for: ${scheduled.toString()}`);

    setTimeout(async () => {
      await sendDailySummaries();
      scheduleDaily();
    }, scheduled.getTime() - now.getTime());
  };

  scheduleDaily();
  console.log('Email scheduler started - daily summaries will be sent at 8 PM');
}

// Manual trigger for testing
export async function triggerDailySummaries() {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_PASSWORD) {
    throw new Error('Gmail credentials not provided');
  }
  
  const emailService = new GmailEmailService();
  const users = await storage.getAllUsers();
  
  const results = [];
  for (const user of users) {
    try {
      const success = await emailService.sendDailyChatSummary(user.id);
      results.push({ userId: user.id, success });
    } catch (error: any) {
      results.push({ userId: user.id, success: false, error: error.message });
    }
  }
  
  return results;
}