// Shared footer for the RFL site.
// Usage: place where the footer should appear (usually just before </body>):
//   <script src="<path-to-root>/components/footer.js"></script>
(function () {
    var script = document.currentScript;
    var root = script.src.replace(/components\/footer\.js(\?.*)?$/, '');

    var css =
        ':where(footer.rfl-footer){background-color:midnightblue;padding:10px;text-align:center;color:white;clear:both}' +
        ':where(footer.rfl-footer p){margin:0}' +
        ':where(footer.rfl-footer img){width:100px;height:auto}';

    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    var footer = document.createElement('footer');
    footer.className = 'rfl-footer';
    footer.innerHTML =
        '<p><a href="' + root + 'index.html"><img src="' + root + 'RFL%20LOGO.png" alt="RFL home" width="100" /></a></p>';

    script.parentNode.insertBefore(footer, script);
})();
