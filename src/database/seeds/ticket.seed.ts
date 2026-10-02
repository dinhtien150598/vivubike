import Ticket from '@modules/ticket/entities/ticket.entity';
import { DEFAULT_PRICE, TicketType } from '@modules/ticket/ticket.constant';
import { Connection } from 'typeorm';

/**
 * Seed one ticket per TicketType (DAY, BLOCK).
 * Create-if-missing by `type`; an existing ticket is left untouched so
 * admin-adjusted prices survive a re-seed. Defaults lifted from the
 * former TicketService boot seeder.
 */
export class TicketSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const repo = connection.getRepository(Ticket);

    let inserted = 0;
    let skipped = 0;

    for (const type of Object.values(TicketType)) {
      const ticket: Ticket = await repo.findOne({ where: { type } });
      if (ticket) {
        skipped++;
        continue;
      }

      const nTicket: Ticket = new Ticket();
      nTicket.name = type === TicketType.DAY ? 'Vé ngày' : 'Vé block';
      nTicket.type = type;
      nTicket.price = DEFAULT_PRICE;
      nTicket.minutesForOriginalPrice = 50;
      nTicket.overTimePrice = 1000;
      nTicket.minutesForOverTimePrice = 5;

      await repo.save(nTicket);
      inserted++;
    }

    return { inserted, updated: 0, skipped };
  }
}
