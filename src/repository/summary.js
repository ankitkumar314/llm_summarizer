const jobs = new Map();


const Job = require('../entity/summaryTable');

module.exports = {
  createJob: async (job) => {
    return await Job.create(job);
  },

  getJob: async (id) => {
    return await Job.findOne({ id });
  },

  updateJob: async (id, data) => {
    return await Job.findOneAndUpdate({ id }, data, { new: true });
  },
};

// module.exports = {
//   createJob: (job) => jobs.set(job.id, job),
//   getJob: (id) => jobs.get(id),
//   updateJob: (id, data) => {
//     const job = jobs.get(id);
//     jobs.set(id, { ...job, ...data });
//   },
// };