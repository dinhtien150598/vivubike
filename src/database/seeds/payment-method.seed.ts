import {
  IPaymentMethod,
  Momo,
  domesticBanks,
  internationalCards,
  vtcPay,
} from '@modules/payment/bank.constant';
import PaymentMethod from '@modules/payment/entities/paymentMethod.entity';
import { toUpper, trim } from 'lodash';
import { Connection } from 'typeorm';

/**
 * Seed the built-in payment methods from `bank.constant.ts`.
 * Upsert by the uppercased `method` name: insert when missing, refresh
 * paymentType/intergratedID/receiverAccount/description when present.
 */
export class PaymentMethodSeed {
  async run(
    connection: Connection,
  ): Promise<{ inserted: number; updated: number; skipped: number }> {
    const repo = connection.getRepository(PaymentMethod);

    const allPaymentMethod: IPaymentMethod[] = [
      ...vtcPay,
      ...internationalCards,
      ...domesticBanks,
      ...Momo,
    ];

    let inserted = 0;
    let updated = 0;

    for (const item of allPaymentMethod) {
      const { paymentType, method, intergratedID, receiverAccount } = item;

      const trimMethod = trim(toUpper(method));
      const pm: PaymentMethod = await repo
        .createQueryBuilder('paymentMethod')
        .where('UPPER(paymentMethod.method) = :nMethod', {
          nMethod: trimMethod,
        })
        .getOne();

      if (!pm) {
        const nPm: PaymentMethod = new PaymentMethod();
        nPm.paymentType = paymentType;
        nPm.method = trimMethod;
        nPm.intergratedID = intergratedID;
        nPm.receiverAccount = receiverAccount;
        nPm.description = item.description;

        await repo.save(nPm);
        inserted++;
      } else {
        await repo.update({ id: pm.id }, item);
        updated++;
      }
    }

    return { inserted, updated, skipped: 0 };
  }
}
