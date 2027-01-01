const { max } = require('./limits.json');
module.exports = count => Number.isInteger(count) && count >= 1 && count <= max;
