const { test } = require('node:test')
const assert = require('node:assert/strict')
const { paths, components } = require('../docs/openapi.json')

test('Dokumentasi endpoint autentikasi tersedia', () => {
    assert.ok(paths['/api/auth/login'].post)
    assert.ok(paths['/api/auth/refresh'].post)
})

test('Konfigurasi keamanan API tersedia', () => {
    assert.equal(components.securitySchemes.JWT.scheme, 'bearer')
    assert.equal(components.securitySchemes.ApiKey.name, 'X-API-Key')
})

test('Dokumentasi endpoint chatbot tersedia', () => {
    assert.ok(paths['/api/chatbot/chat'].post)
})