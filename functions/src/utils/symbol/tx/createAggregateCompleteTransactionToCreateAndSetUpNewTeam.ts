import {
  AccountAddressRestrictionTransaction,
  AddressRestrictionFlag,
  AggregateTransaction,
  AggregateTransactionCosignature,
  Deadline,
  defaultChronoUnit,
  MultisigAccountModificationTransaction,
  PlainMessage,
  TransferTransaction,
  UnresolvedAddress,
} from 'symbol-sdk';
import { logger } from '../../firebase/logger';
import { getAdminUser } from '../../../v1/model/admin/users';
import { AdminUserTx } from '../../../v1/model/admin/users/txs';
import {
  EncryptedAccount,
  MultisigAccounts,
  restoreAccountFromEncryptedAccount,
  restoreAccountFromPrivateKey,
  restoreAccountsFromAdminUser,
} from '../account';
import {
  getEpochAdjustment,
  getGenerationHashSeed,
  getNetworkType,
} from '../network';
import { AdminUserYearTeam } from '../../../v1/model/admin/users/years/teams';
import {
  getPublicUserYearTeam,
  PublicUserYearTeam,
} from '../../../v1/model/public/users/years/teams';

export const createAggregateCompleteTransactionToCreateAndSetUpNewTeam = async (
  feeBillingAccountPrivateKey: string,
  messageReceivingAccountPrivateKey: string,
  dataEncryptionKey: string,
  userId: string,
  adminUserYearTeam: AdminUserYearTeam,
): Promise<AdminUserTx> => {
  if (!userId) {
    throw Error('userId is undefined');
  }
  const adminUser = await getAdminUser(userId);
  if (!adminUser) {
    throw Error('adminUser is undefined');
  }
  logger.debug({ adminUser });

  const feeBillingAccount = await restoreAccountFromPrivateKey(
    feeBillingAccountPrivateKey,
  );
  const messageReceivingAccount = await restoreAccountFromPrivateKey(
    messageReceivingAccountPrivateKey,
  );
  const multisigAccounts: MultisigAccounts = await restoreAccountsFromAdminUser(
    adminUser,
    dataEncryptionKey,
  );

  if (!adminUserYearTeam.teamSaltHexString) {
    throw Error('teamSaltHexString is not valid');
  }
  if (!adminUserYearTeam.teamIvHexString) {
    throw Error('teamSaltHexString is not valid');
  }
  if (!adminUserYearTeam.teamEncryptedPrivateKey) {
    throw Error('teamSaltHexString is not valid');
  }
  if (!adminUserYearTeam.teamPublicKey) {
    throw Error('teamSaltHexString is not valid');
  }
  if (!adminUserYearTeam.teamAddress) {
    throw Error('teamSaltHexString is not valid');
  }
  const teamEncryptedAccount: EncryptedAccount = {
    saltHexString: adminUserYearTeam.teamSaltHexString,
    ivHexString: adminUserYearTeam.teamIvHexString,
    encryptedPrivateKey: adminUserYearTeam.teamEncryptedPrivateKey,
    publicKey: adminUserYearTeam.teamPublicKey,
    address: adminUserYearTeam.teamAddress,
  };
  const teamAccount = await restoreAccountFromEncryptedAccount(
    teamEncryptedAccount,
    dataEncryptionKey,
  );

  const multisigAccount = multisigAccounts.multisigAccount;
  const multisigCosignatory1Account =
    multisigAccounts.multisigCosignatory1Account;
  const multisigCosignatory2Account =
    multisigAccounts.multisigCosignatory2Account;
  const multisigCosignatory3Account =
    multisigAccounts.multisigCosignatory3Account;

  const epochAdjustment = await getEpochAdjustment();
  logger.debug('epochAdjustment', { epochAdjustment });
  const deadline = Deadline.create(epochAdjustment, 6, defaultChronoUnit);
  logger.debug('deadline', { deadline });
  const networkType = await getNetworkType();
  logger.debug('networkType', { networkType });

  const serviceId = messageReceivingAccount.address.plain();
  const serviceName = 'NEMTUS Hackathon Hack+';
  const description = `CreateAndSetUpNewTeam${adminUserYearTeam.yearId}`;

  logger.debug('embeddedTransferTransaction');
  const messageJson = {
    serviceId,
    serviceName,
    userId,
    userMultisigAddress: multisigAccount.address.plain(),
    description,
  };
  logger.debug('messageJson', { messageJson });
  const messageString = JSON.stringify(messageJson);
  logger.debug('messageString', { messageString });
  const embeddedTransferTransaction = TransferTransaction.create(
    deadline,
    teamAccount.address,
    [],
    PlainMessage.create(messageString),
    networkType,
  ).toAggregate(feeBillingAccount.publicAccount);

  logger.debug('embeddedTransferTransaction2');
  const message2Json = {
    serviceId,
    serviceName,
    userId: adminUser.id,
    yearId: adminUserYearTeam.yearId,
    teamId: adminUserYearTeam.id,
    userMultisigAddress: multisigAccount.address.plain(),
    teamMultisigAddress: teamAccount.address.plain(),
    description,
  };
  logger.debug('message2Json', { message2Json });
  const message2String = JSON.stringify(message2Json);
  logger.debug('message2String', { message2String });
  const embeddedTransferTransaction2 = TransferTransaction.create(
    deadline,
    messageReceivingAccount.address,
    [],
    PlainMessage.create(message2String),
    networkType,
  ).toAggregate(teamAccount.publicAccount);

  logger.debug('embeddedTransferTransaction3');
  const publicUserYearTeam = await getPublicUserYearTeam(
    userId,
    adminUserYearTeam.yearId,
    adminUserYearTeam.id,
  );
  if (!publicUserYearTeam) {
    throw Error('publicUserYearTeam is undefined');
  }
  const message3Json = { users: publicUserYearTeam.users };
  logger.debug('message3Json', { message3Json });
  const message3String = JSON.stringify(message3Json);
  logger.debug('message3String', { message3String });
  const embeddedTransferTransaction3 = TransferTransaction.create(
    deadline,
    messageReceivingAccount.address,
    [],
    PlainMessage.create(message3String),
    networkType,
  ).toAggregate(teamAccount.publicAccount);

  const copiedPublicUserYearTeam: Partial<PublicUserYearTeam> = Object.assign(
    {},
    publicUserYearTeam,
  );
  delete copiedPublicUserYearTeam.users;
  delete copiedPublicUserYearTeam.addressForPrizeReceipt;
  const message4Json = { team: copiedPublicUserYearTeam };
  logger.debug('message4Json', { message4Json });
  const message4String = JSON.stringify(message4Json);
  logger.debug('message3String', { message3String });
  const embeddedTransferTransaction4 = TransferTransaction.create(
    deadline,
    messageReceivingAccount.address,
    [],
    PlainMessage.create(message4String),
    networkType,
  ).toAggregate(teamAccount.publicAccount);

  logger.debug('embeddedAccountAddressRestrictionTransaction1of4');
  const embeddedAccountAddressRestrictionTransaction =
    AccountAddressRestrictionTransaction.create(
      deadline,
      AddressRestrictionFlag.AllowIncomingAddress,
      [teamAccount.address],
      [],
      networkType,
    ).toAggregate(multisigAccount.publicAccount);

  logger.debug('embeddedMultisigAccountModificationTransaction');
  const minApprovalDelta = 1;
  const minRemovalDelta = 1;
  const addressAdditions: UnresolvedAddress[] = [multisigAccount.address];
  const addressDeletions: UnresolvedAddress[] = [];
  const embeddedMultisigAccountModificationTransaction =
    MultisigAccountModificationTransaction.create(
      deadline,
      minApprovalDelta,
      minRemovalDelta,
      addressAdditions,
      addressDeletions,
      networkType,
    ).toAggregate(teamAccount.publicAccount);

  logger.debug('embeddedAccountAddressRestrictionTransaction1of4');
  const restrictionAdditionsForMultisigAccount: UnresolvedAddress[] = [
    feeBillingAccount.address,
    messageReceivingAccount.address,
    multisigAccount.address,
    multisigCosignatory1Account.address,
    multisigCosignatory2Account.address,
    multisigCosignatory3Account.address,
  ];
  const restrictionDeletionsForMultisigAccount: UnresolvedAddress[] = [];
  const embeddedAccountAddressRestrictionTransaction2 =
    AccountAddressRestrictionTransaction.create(
      deadline,
      AddressRestrictionFlag.AllowIncomingAddress,
      restrictionAdditionsForMultisigAccount,
      restrictionDeletionsForMultisigAccount,
      networkType,
    ).toAggregate(teamAccount.publicAccount);

  logger.debug('aggregateTransaction');
  const embeddedTransactions = [
    embeddedTransferTransaction,
    embeddedTransferTransaction2,
    embeddedTransferTransaction3,
    embeddedTransferTransaction4,
    embeddedAccountAddressRestrictionTransaction,
    embeddedMultisigAccountModificationTransaction,
    embeddedAccountAddressRestrictionTransaction2,
  ];
  const initialEmptyCosignatures: AggregateTransactionCosignature[] = [];
  const feeMultiplier = 100;
  const requiredCosignatories = 3;
  const aggregateCompleteTransaction = AggregateTransaction.createComplete(
    deadline,
    embeddedTransactions,
    networkType,
    initialEmptyCosignatures,
  ).setMaxFeeForAggregate(feeMultiplier, requiredCosignatories);

  const generationHashSeed = await getGenerationHashSeed();
  logger.debug('generagionHashSeed', {
    generationHashSeed,
  });

  const signedAggregateCompleteTransactionWithCosignatures =
    feeBillingAccount.signTransactionWithCosignatories(
      aggregateCompleteTransaction,
      [teamAccount, multisigCosignatory1Account, multisigCosignatory2Account],
      generationHashSeed,
    );

  const hash = signedAggregateCompleteTransactionWithCosignatures.hash;
  const payload = signedAggregateCompleteTransactionWithCosignatures.payload;
  const publicKey =
    signedAggregateCompleteTransactionWithCosignatures.signerPublicKey;
  const type = signedAggregateCompleteTransactionWithCosignatures.type;

  const adminUserTx: AdminUserTx = {
    id: hash,
    userId,
    hash,
    payload,
    publicKey,
    type,
    networkType,
    description,
    createdAt: new Date(),
    updatedAt: new Date(),
    announced: false,
    unconfirmed: false,
    confirmed: false,
    finalized: false,
    expired: false,
    error: false,
  };
  logger.debug({ adminUserTx });
  return adminUserTx;
};
