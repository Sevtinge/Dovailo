import app from '../hono/hono';
import result from '../model/result';
import themeService from '../service/theme-service';

app.get('/theme/list', async (c) => {
	const data = await themeService.list(c);
	return c.json(result.ok(data));
});

app.post('/theme/uploadInit', async (c) => {
	const data = await themeService.uploadInit(c, await c.req.json());
	return c.json(result.ok(data));
});

app.post('/theme/uploadFile', async (c) => {
	const data = await themeService.uploadFile(c);
	return c.json(result.ok(data));
});

app.post('/theme/commit', async (c) => {
	const data = await themeService.commit(c, await c.req.json());
	return c.json(result.ok(data));
});

app.post('/theme/abort', async (c) => {
	await themeService.abort(c, await c.req.json());
	return c.json(result.ok());
});

app.put('/theme/activate', async (c) => {
	const data = await themeService.activate(c, await c.req.json());
	return c.json(result.ok(data));
});

app.put('/theme/policy', async (c) => {
	const data = await themeService.setPolicy(c, await c.req.json());
	return c.json(result.ok(data));
});

app.delete('/theme/delete', async (c) => {
	const themeId = c.req.query('themeId');
	const data = await themeService.remove(c, { themeId });
	return c.json(result.ok(data));
});
