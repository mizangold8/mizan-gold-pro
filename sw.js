/* Service Worker لـ Mizan Gold Pro — يجعل التثبيت على الجهاز ممكنًا ويحافظ على العمل أوفلاين.
 * التنقلات: الشبكة أولًا ثم الكاش (حتى لا تعلق نسخة قديمة من الصفحة)،
 * أصول التطبيق الثابتة: كاش ثم تحديث بالخلفية. أي فشل يُسجَّل في الكونسول بوضوح. */
'use strict';

var CACHE_NAME = 'mizan-gold-pro-v47';
var APP_SHELL = [
    './',
    './index.html',
    './gold-math.js?v=9',
    './qr-code.js?v=2',
    './supabase-config.js?v=5',
    './supabase-db.js?v=9',
    './chart-of-accounts.json',
    './manifest.webmanifest',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-512.png',
    './apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return cache.addAll(APP_SHELL);
        }).then(function () {
            return self.skipWaiting();
        }).catch(function (error) {
            console.error('فشل تجهيز كاش تطبيق Mizan Gold Pro أثناء التثبيت:', error);
        })
    );
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (names) {
            return Promise.all(names.map(function (name) {
                if (name !== CACHE_NAME) {
                    console.info('حذف كاش قديم لتطبيق Mizan Gold Pro:', name);
                    return caches.delete(name);
                }
                return undefined;
            }));
        }).then(function () {
            return self.clients.claim();
        }).catch(function (error) {
            console.error('فشل تفعيل Service Worker لتطبيق Mizan Gold Pro:', error);
        })
    );
});

self.addEventListener('fetch', function (event) {
    var request = event.request;
    if (request.method !== 'GET') return;
    var url = new URL(request.url);
    if (url.origin !== self.location.origin) return; // طلبات خارجية (Supabase/CDN) تمر كما هي

    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).then(function (response) {
                var copy = response.clone();
                caches.open(CACHE_NAME).then(function (cache) {
                    cache.put('./index.html', copy);
                }).catch(function (error) {
                    console.error('تعذر تحديث نسخة الصفحة في الكاش:', error);
                });
                return response;
            }).catch(function (error) {
                console.error('تعذر جلب الصفحة من الشبكة — الرجوع لنسخة الكاش:', error);
                return caches.match('./index.html', { ignoreSearch: true });
            })
        );
        return;
    }

    event.respondWith(
        caches.match(request).then(function (cached) {
            var network = fetch(request).then(function (response) {
                if (response && response.ok) {
                    var copy = response.clone();
                    caches.open(CACHE_NAME).then(function (cache) {
                        cache.put(request, copy);
                    }).catch(function (error) {
                        console.error('تعذر حفظ ملف التطبيق في الكاش:', error);
                    });
                }
                return response;
            }).catch(function (error) {
                console.error('تعذر جلب ملف التطبيق من الشبكة:', error);
                if (cached) return cached;
                throw error;
            });
            return cached || network;
        })
    );
});
