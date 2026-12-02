import app from '../hono/hono';
import emailService from '../service/email-service';
import result from '../model/result';
import userContext from '../security/user-context';
import attService from '../service/att-service';
import aiService from '../service/ai-service';

app.get('/email/list', async (c) => {
	const data = await emailService.list(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.get('/email/unreadCount', async (c) => {
	const data = await emailService.unreadCounts(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.get('/email/latest', async (c) => {
	const list = await emailService.latest(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok(list));
});

app.delete('/email/delete', async (c) => {
	await emailService.delete(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok());
});

app.get('/email/trashList', async (c) => {
	const data = await emailService.trashList(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.put('/email/restore', async (c) => {
	await emailService.restore(c, await c.req.json(), userContext.getUserId(c));
	return c.json(result.ok());
});

app.delete('/email/permanentDelete', async (c) => {
	await emailService.permanentDelete(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok());
});

app.delete('/email/emptyTrash', async (c) => {
	await emailService.emptyTrash(c, userContext.getUserId(c));
	return c.json(result.ok());
});

app.get('/email/attList', async (c) => {
	const attList = await attService.list(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok(attList));
});

app.post('/email/send', async (c) => {
	const email = await emailService.send(c, await c.req.json(), userContext.getUserId(c));
	return c.json(result.ok(email));
});

app.put('/email/read', async (c) => {
	await emailService.read(c, await c.req.json(), userContext.getUserId(c));
	return c.json(result.ok());
})

app.post('/email/ai/summarize', async (c) => {
	const data = await aiService.summarizeEmail(c, await c.req.json(), userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.post('/email/ai/translate', async (c) => {
	const data = await aiService.translateEmail(c, await c.req.json(), userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.get('/email/raw', async (c) => {
	const data = await emailService.getRaw(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.get('/email/download', async (c) => {
	const { eml, filename } = await emailService.downloadEml(c, c.req.query(), userContext.getUserId(c));
	const asciiFallback = filename.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_') || 'email.eml';
	return new Response(eml, {
		status: 200,
		headers: {
			'Content-Type': 'message/rfc822; charset=utf-8',
			'Content-Disposition': `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
			'Cache-Control': 'no-store'
		}
	});
});

