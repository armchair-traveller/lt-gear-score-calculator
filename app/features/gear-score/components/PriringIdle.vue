<template>
  <span class="priring-idle" aria-hidden="true">
    <!-- Match the score sheet's orange ears and cream face while preserving the dark eyes. -->
    <svg width="0" height="0" class="absolute" focusable="false">
      <defs>
        <filter id="priring-tangerine" color-interpolation-filters="sRGB">
          <feComponentTransfer>
            <feFuncR type="table" tableValues=".05 .15 .31 .49 .74 .86 .93 .97 1" />
            <feFuncG type="table" tableValues=".03 .14 .4 .52 .56 .68 .83 .9 .97" />
            <feFuncB type="table" tableValues=".06 .24 .31 .36 .45 .57 .7 .84 1" />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>
    <span class="priring-body" />
  </span>
</template>
