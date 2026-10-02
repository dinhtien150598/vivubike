import NotificationTopic from '@modules/notification/entities/notificationTopic.entity';
import { Topics } from '@modules/notification/notification.constant';
import { Connection } from 'typeorm';

/**
 * Seed the notification topics from the `Topics` constant.
 * Create-if-missing by `name`; seeded topics are not deleteable.
 */
export class NotificationTopicSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const repo = connection.getRepository(NotificationTopic);

    let inserted = 0;
    let skipped = 0;

    for (const name of Object.values(Topics)) {
      const topic = await repo.findOne({ where: { name } });
      if (topic) {
        skipped++;
        continue;
      }

      const nTopic = new NotificationTopic();
      nTopic.name = name;
      nTopic.deleteable = false;

      await repo.save(nTopic);
      inserted++;
    }

    return { inserted, updated: 0, skipped };
  }
}
