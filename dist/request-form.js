/* ==========================================================
   견적 문의서 → 구글폼으로 보내기
   - 아래 FORM_ACTION 과 ENTRY 번호를 채우면, 페이지의 문의서를 보낼 때 답이 구글폼에 저장됩니다.
   - 번호는 구글폼 스크립트(구글폼/견적문의폼_만들기.gs)의 printEntryIds 를 실행하면 나와요.
   - 번호를 채우기 전에는 '보내기'를 누르면 구글폼 원래 화면이 새 창으로 열립니다. (입력이 사라지지 않게 안내)
   ========================================================== */
(function () {
  'use strict';

  /* ---- 여기를 채우면 연결됩니다 ---- */
  var FORM_ACTION = ''; // 예) https://docs.google.com/forms/d/e/1FAIpQL.../formResponse
  var FORM_VIEW = 'https://docs.google.com/forms/d/11j-2IS2apPbk5Aj6lafvmuQ6fMG5o85CS0MBVuF5-po/viewform';
  var ENTRY = {
    name: '',      // 이름
    phone: '',     // 연락처 (휴대폰)
    time: '',      // 연락받기 편한 시간
    date: '',      // 이사 희망 날짜  (예: 'entry.123' 만 적으면 _year/_month/_day 는 자동)
    flex: '',      // 날짜 조정이 가능한가요?
    from: '',      // 지금 사는 곳 (지역)
    fromFloor: '', // 지금 집 층수
    fromEv: '',    // 지금 집 엘리베이터
    to: '',        // 이사 갈 곳 (지역)
    toFloor: '',   // 이사 갈 집 층수
    toEv: '',      // 이사 갈 집 엘리베이터
    size: '',      // 지금 집 크기
    family: '',    // 함께 이사하는 가족 수
    grade: '',     // 관심 있는 서비스 등급
    items: '',     // 따로 신경 써야 할 짐이 있나요?
    visit: '',     // 방문 상담을 원하시나요?
    memo: '',      // 더 알려 주실 내용
    agree: ''      // 개인정보 동의
  };
  /* ---------------------------------- */

  var form = document.getElementById('req-form');
  if (!form) return;
  var errorBox = document.getElementById('req-error');
  var done = document.getElementById('req-done');
  var submit = document.getElementById('req-submit');
  var ready = !!FORM_ACTION && Object.keys(ENTRY).every(function (k) { return !!ENTRY[k]; });

  function showError(msg, field) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
    if (field) field.focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errorBox.hidden = true;

    // 필수 칸 확인 (빠진 첫 칸으로 이동)
    var required = Array.prototype.slice.call(form.querySelectorAll('[required]'));
    for (var i = 0; i < required.length; i++) {
      var f = required[i];
      var empty = f.type === 'checkbox' ? !f.checked : !f.value.trim();
      if (empty || !f.checkValidity()) {
        var label = form.querySelector('label[for="' + f.id + '"]');
        var name = label ? label.textContent.replace('필수', '').trim() : '필수 항목';
        if (f.id === 'rq-agree') name = '개인정보 수집·이용 동의';
        showError(empty ? name + ' 칸을 채워 주세요.' : name + ' 형식을 확인해 주세요. 예) 010-1234-5678', f);
        return;
      }
    }

    // 아직 구글폼 번호가 연결되지 않았으면: 구글폼 원래 화면으로 안내
    if (!ready) {
      showError('지금은 문의서 연결을 준비 중이에요. 새 창으로 열리는 구글폼에 같은 내용을 남겨 주세요. 급하시면 1899-0123으로 전화 주세요.');
      window.open(FORM_VIEW, '_blank', 'noopener');
      return;
    }

    var data = new URLSearchParams();
    function put(key, value) { if (value) data.append(ENTRY[key], value); }
    var v = function (id) { return document.getElementById(id).value.trim(); };
    put('name', v('rq-name'));
    put('phone', v('rq-phone'));
    put('time', v('rq-time'));
    var d = v('rq-date');
    if (d) {
      var p = d.split('-');
      data.append(ENTRY.date + '_year', p[0]);
      data.append(ENTRY.date + '_month', String(parseInt(p[1], 10)));
      data.append(ENTRY.date + '_day', String(parseInt(p[2], 10)));
    }
    put('flex', v('rq-flex'));
    put('from', v('rq-from'));
    put('fromFloor', v('rq-from-floor'));
    put('fromEv', v('rq-from-ev'));
    put('to', v('rq-to'));
    put('toFloor', v('rq-to-floor'));
    put('toEv', v('rq-to-ev'));
    put('size', v('rq-size'));
    put('family', v('rq-family'));
    put('grade', v('rq-grade'));
    Array.prototype.slice.call(form.querySelectorAll('input[name="items"]:checked')).forEach(function (c) { put('items', c.value); });
    put('visit', v('rq-visit'));
    put('memo', v('rq-memo'));
    put('agree', '동의합니다');
    data.append('pageHistory', '0,1,2,3'); // 여러 쪽으로 된 구글폼에 한 번에 보내기 위한 값

    submit.disabled = true;
    submit.textContent = '보내는 중…';
    fetch(FORM_ACTION, { method: 'POST', mode: 'no-cors', body: data })
      .then(function () {
        form.hidden = true;
        done.hidden = false;
        done.focus();
      })
      .catch(function () {
        submit.disabled = false;
        submit.textContent = '견적 문의 보내기';
        showError('인터넷 연결을 확인하고 다시 보내 주세요. 계속 안 되면 1899-0123으로 전화 주세요.');
      });
  });
})();
