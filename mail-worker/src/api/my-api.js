import app from '../hono/hono';
import userService from '../service/user-service';
import result from '../model/result';
import userContext from '../security/user-context';

app.get('/my/loginUserInfo', async (c) => {
	const user = await userService.loginUserInfo(c, userContext.getUserId(c));
	return c.json(result.ok(user));
});

app.put('/my/resetPassword', async (c) => {
	await userService.resetPassword(c, await c.req.json(), userContext.getUserId(c));
	return c.json(result.ok());
});

app.put('/my/setAvatar', async (c) => {
	const avatar = await userService.setAvatar(c, await c.req.json(), userContext.getUserId(c));
	return c.json(result.ok(avatar));
});

app.put('/my/setUiTheme', async (c) => {
	const uiTheme = await userService.setUiTheme(c, await c.req.json(), userContext.getUserId(c));
	return c.json(result.ok(uiTheme));
});

app.delete('/my/deleteAvatar', async (c) => {
	await userService.deleteAvatar(c, userContext.getUserId(c));
	return c.json(result.ok());
});

app.delete('/my/delete', async (c) => {
	await userService.delete(c, userContext.getUserId(c));
	return c.json(result.ok());
});


