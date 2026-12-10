import app from './app.js';
app.listen(process.env.PORT || 4000, () => console.log('FlowDesk API up on :' + (process.env.PORT || 4000)));
