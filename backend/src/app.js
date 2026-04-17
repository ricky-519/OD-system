const express = require('express');
const cors = require('cors');

const env = require('./config/env');
const requestId = require('./middleware/requestId');
const logger = require('./middleware/logger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const v1Routes = require('./routes/v1');

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json());
app.use(requestId);
app.use(logger);

app.use('/v1', v1Routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;