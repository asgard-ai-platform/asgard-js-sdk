import { ReactNode } from 'react';
import { TemplateBox, TemplateBoxContent } from '../template-box';
import styles from './audio-template.module.scss';
import { ConversationBotMessage, AudioMessageTemplate } from '@asgard-js/core';
import { useAsgardThemeContext } from '../../../context/asgard-theme-context';

interface AudioTemplateProps {
  message: ConversationBotMessage;
}

export function AudioTemplate(props: AudioTemplateProps): ReactNode {
  const { message } = props;
  const template = message.message.template as AudioMessageTemplate;
  const { originalContentUrl } = template;

  const { template: themeTemplate } = useAsgardThemeContext();

  return (
    <TemplateBox
      className="asgard-audio-template"
      type="bot"
      direction="horizontal"
      style={themeTemplate?.AudioMessageTemplate?.style}
    >
      <TemplateBoxContent quickReplies={template.quickReplies} message={message}>
        <div className={styles.audio_box}>
          <audio
            className={styles.audio_player}
            src={originalContentUrl}
            controls
            controlsList="nodownload nofullscreen noremoteplayback"
            preload="none"
          />
        </div>
      </TemplateBoxContent>
    </TemplateBox>
  );
}
