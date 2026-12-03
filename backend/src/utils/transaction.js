const mongoose = require('mongoose');

async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    // Standalone MongoDB (e.g., local single node or non-RS test DB) does not support transactions
    if (
      err.code === 20 ||
      err.codeName === 'IllegalOperation' ||
      /Transaction numbers are only allowed on a replica set/i.test(err.message)
    ) {
      return work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

module.exports = { runInTransaction };
